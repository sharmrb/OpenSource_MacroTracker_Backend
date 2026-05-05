import { Request, Response } from 'express';
import { pool } from '../db/pool';
import { searchOFF, lookupBarcodeOFF } from '../services/openFoodFacts';
import { searchUSDA } from '../services/usda';
import { AuthRequest } from '../types';
import { logger } from '../utils/logger';

// Search: try local DB first, fall back to OFF + USDA
export async function searchFoods(req: Request, res: Response): Promise<void> {
  const q = (req.query.q as string || '').trim();
  const source = (Array.isArray(req.query.source) ? req.query.source[0] : req.query.source as string) || 'all';

  if (!q) {
    res.status(400).json({ error: 'Query parameter "q" is required' });
    return;
  }

  // Always search local DB
  const localResult = await pool.query(
    `SELECT * FROM foods
     WHERE to_tsvector('english', name) @@ plainto_tsquery('english', $1)
        OR name ILIKE $2
     ORDER BY verified DESC, name
     LIMIT 20`,
    [q, `%${q}%`]
  );

  const localFoods = localResult.rows;

  if (source === 'local') {
    res.json({ foods: localFoods, source: 'local' });
    return;
  }

  // Fetch from external APIs in parallel
  const [offFoods, usdaFoods] = await Promise.allSettled([
    source !== 'usda' ? searchOFF(q) : Promise.resolve([]),
    source !== 'off' ? searchUSDA(q) : Promise.resolve([]),
  ]);

  const external = [
    ...(offFoods.status === 'fulfilled' ? offFoods.value : []),
    ...(usdaFoods.status === 'fulfilled' ? usdaFoods.value : []),
  ];

  logger.debug('food search', { q, local: localFoods.length, external: external.length });

  res.json({
    foods: localFoods,
    external,
  });
}

// Barcode lookup: local DB → Open Food Facts
export async function lookupBarcode(req: Request, res: Response): Promise<void> {
  const barcode = req.params['barcode'] as string;

  // Check local DB first
  const local = await pool.query(`SELECT * FROM foods WHERE barcode = $1`, [barcode]);
  if (local.rows[0]) {
    logger.debug('barcode lookup: local hit', { barcode });
    res.json({ food: local.rows[0], source: 'local' });
    return;
  }

  // Try Open Food Facts
  logger.debug('barcode lookup: fetching from Open Food Facts', { barcode });
  const offFood = await lookupBarcodeOFF(barcode);
  if (!offFood) {
    logger.debug('barcode lookup: not found', { barcode });
    res.status(404).json({ error: 'Product not found' });
    return;
  }

  // Cache it in local DB for next time
  const inserted = await pool.query(
    `INSERT INTO foods (name, brand, barcode, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
                        fiber_per_100g, sugar_per_100g, sodium_per_100mg, source, verified)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
     ON CONFLICT (barcode) DO UPDATE SET name = EXCLUDED.name
     RETURNING *`,
    [
      offFood.name, offFood.brand, offFood.barcode,
      offFood.calories_per_100g, offFood.protein_per_100g, offFood.carbs_per_100g, offFood.fat_per_100g,
      offFood.fiber_per_100g ?? null, offFood.sugar_per_100g ?? null, offFood.sodium_per_100mg ?? null,
      offFood.source, offFood.verified,
    ]
  );

  res.json({ food: inserted.rows[0], source: 'openfoodfacts' });
}

// User-contributed food submission
export async function contributeFood(req: AuthRequest, res: Response): Promise<void> {
  const { name, brand, barcode, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
          fiber_per_100g, sugar_per_100g, sodium_per_100mg } = req.body;

  const result = await pool.query(
    `INSERT INTO foods (name, brand, barcode, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
                        fiber_per_100g, sugar_per_100g, sodium_per_100mg, source, verified, contributor_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'user',false,$11)
     RETURNING *`,
    [
      name, brand || null, barcode || null,
      calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g,
      fiber_per_100g ?? null, sugar_per_100g ?? null, sodium_per_100mg ?? null,
      req.userId,
    ]
  );

  logger.info('food contribution submitted', {
    name,
    userId: req.userId ? req.userId.slice(0, 8) + '…' : undefined,
  });

  res.status(201).json({ food: result.rows[0] });
}

// Get a single food by ID
export async function getFood(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const result = await pool.query(`SELECT * FROM foods WHERE id = $1`, [id]);

  if (!result.rows[0]) {
    res.status(404).json({ error: 'Food not found' });
    return;
  }

  res.json({ food: result.rows[0] });
}

import { Response } from 'express';
import { pool } from '../db/pool';
import { AuthRequest } from '../types';
import { logger } from '../utils/logger';

// Add a food entry to today's log
export async function addLog(req: AuthRequest, res: Response): Promise<void> {
  const { food_id, meal_type, serving_g, logged_at } = req.body;

  const result = await pool.query(
    `INSERT INTO food_logs (user_id, food_id, meal_type, serving_g, logged_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [req.userId, food_id, meal_type, serving_g, logged_at || new Date()]
  );

  logger.info('log entry added', {
    userId: req.userId,
    foodId: food_id,
    meal_type,
    serving_g,
  });

  res.status(201).json({ log: result.rows[0] });
}

// Get all logs for a given date (YYYY-MM-DD), defaulting to today
export async function getLogs(req: AuthRequest, res: Response): Promise<void> {
  const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);

  const result = await pool.query(
    `SELECT
       fl.id, fl.meal_type, fl.serving_g, fl.logged_at,
       f.id AS food_id, f.name, f.brand,
       ROUND((f.calories_per_100g * fl.serving_g / 100)::numeric, 1) AS calories,
       ROUND((f.protein_per_100g  * fl.serving_g / 100)::numeric, 1) AS protein_g,
       ROUND((f.carbs_per_100g    * fl.serving_g / 100)::numeric, 1) AS carbs_g,
       ROUND((f.fat_per_100g      * fl.serving_g / 100)::numeric, 1) AS fat_g
     FROM food_logs fl
     JOIN foods f ON f.id = fl.food_id
     WHERE fl.user_id = $1
       AND fl.logged_at::date = $2::date
     ORDER BY fl.logged_at`,
    [req.userId, date]
  );

  // Group by meal type
  const meals: Record<string, typeof result.rows> = {
    breakfast: [],
    lunch: [],
    dinner: [],
    snack: [],
  };

  for (const row of result.rows) {
    meals[row.meal_type].push(row);
  }

  // Compute daily totals
  const totals = result.rows.reduce(
    (acc, row) => ({
      calories: acc.calories + parseFloat(row.calories),
      protein_g: acc.protein_g + parseFloat(row.protein_g),
      carbs_g: acc.carbs_g + parseFloat(row.carbs_g),
      fat_g: acc.fat_g + parseFloat(row.fat_g),
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
  );

  res.json({ date, meals, totals });
}

// Delete a log entry
export async function deleteLog(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;

  const result = await pool.query(
    `DELETE FROM food_logs WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, req.userId]
  );

  if (!result.rows[0]) {
    res.status(404).json({ error: 'Log entry not found' });
    return;
  }

  logger.info('log entry deleted', { logId: id, userId: req.userId });

  res.json({ deleted: id });
}

// Export all logs as a CSV file
export async function exportLogs(req: AuthRequest, res: Response): Promise<void> {
  const result = await pool.query(
    `SELECT
       fl.logged_at::date AS date,
       fl.meal_type AS meal,
       f.name AS food_name,
       f.brand,
       fl.serving_g,
       ROUND((f.calories_per_100g * fl.serving_g / 100)::numeric, 1) AS calories,
       ROUND((f.protein_per_100g  * fl.serving_g / 100)::numeric, 1) AS protein_g,
       ROUND((f.carbs_per_100g    * fl.serving_g / 100)::numeric, 1) AS carbs_g,
       ROUND((f.fat_per_100g      * fl.serving_g / 100)::numeric, 1) AS fat_g
     FROM food_logs fl
     JOIN foods f ON f.id = fl.food_id
     WHERE fl.user_id = $1
     ORDER BY fl.logged_at::date DESC, fl.logged_at ASC`,
    [req.userId]
  );

  const escapeField = (value: unknown): string => {
    const str = value === null || value === undefined ? '' : String(value);
    // Wrap in quotes if the field contains a comma, double-quote, or newline;
    // also escape any embedded double-quotes by doubling them.
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const header = 'date,meal,food_name,brand,serving_g,calories,protein_g,carbs_g,fat_g';
  const rows = result.rows.map((row) =>
    [
      row.date,
      row.meal,
      row.food_name,
      row.brand,
      row.serving_g,
      row.calories,
      row.protein_g,
      row.carbs_g,
      row.fat_g,
    ]
      .map(escapeField)
      .join(',')
  );

  const csv = [header, ...rows].join('\n');
  const today = new Date().toISOString().slice(0, 10);

  logger.info('logs exported', { userId: req.userId, rows: result.rows.length });

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="macrofree-export-${today}.csv"`);
  res.send(csv);
}

// Weekly history — daily macro totals for the last N days
export async function getHistory(req: AuthRequest, res: Response): Promise<void> {
  const days = Math.min(parseInt((req.query.days as string) || '7'), 90);

  const result = await pool.query(
    `SELECT
       fl.logged_at::date AS date,
       ROUND(SUM(f.calories_per_100g * fl.serving_g / 100)::numeric, 1) AS total_calories,
       ROUND(SUM(f.protein_per_100g  * fl.serving_g / 100)::numeric, 1) AS total_protein_g,
       ROUND(SUM(f.carbs_per_100g    * fl.serving_g / 100)::numeric, 1) AS total_carbs_g,
       ROUND(SUM(f.fat_per_100g      * fl.serving_g / 100)::numeric, 1) AS total_fat_g,
       COUNT(fl.id) AS entries
     FROM food_logs fl
     JOIN foods f ON f.id = fl.food_id
     WHERE fl.user_id = $1
       AND fl.logged_at >= NOW() - ($2 || ' days')::interval
     GROUP BY fl.logged_at::date
     ORDER BY date DESC`,
    [req.userId, days]
  );

  res.json({ history: result.rows, days });
}

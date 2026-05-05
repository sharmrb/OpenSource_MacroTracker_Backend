import axios from 'axios';
import { Food } from '../types';
import { logger } from '../utils/logger';

const BASE_URL = process.env.OPEN_FOOD_FACTS_URL || 'https://world.openfoodfacts.org';

interface OFFProduct {
  product_name?: string;
  brands?: string;
  code?: string;
  nutriments?: {
    'energy-kcal_100g'?: number;
    proteins_100g?: number;
    carbohydrates_100g?: number;
    fat_100g?: number;
    fiber_100g?: number;
    sugars_100g?: number;
    sodium_100g?: number;
  };
}

function mapOFFProduct(product: OFFProduct): Omit<Food, 'id' | 'created_at' | 'contributor_id'> | null {
  const n = product.nutriments;
  if (!product.product_name || !n) return null;

  // OFF stores sodium in g/100g, we store in mg/100g
  const sodiumMg = n.sodium_100g != null ? n.sodium_100g * 1000 : undefined;

  return {
    name: product.product_name,
    brand: product.brands || undefined,
    barcode: product.code || undefined,
    calories_per_100g: n['energy-kcal_100g'] ?? 0,
    protein_per_100g: n.proteins_100g ?? 0,
    carbs_per_100g: n.carbohydrates_100g ?? 0,
    fat_per_100g: n.fat_100g ?? 0,
    fiber_per_100g: n.fiber_100g ?? undefined,
    sugar_per_100g: n.sugars_100g ?? undefined,
    sodium_per_100mg: sodiumMg,
    source: 'openfoodfacts',
    verified: false,
  };
}

export async function searchOFF(query: string, page = 1): Promise<Omit<Food, 'id' | 'created_at' | 'contributor_id'>[]> {
  logger.debug('OFF search: start', { query, page });
  const start = Date.now();
  try {
    const { data, status } = await axios.get(`${BASE_URL}/cgi/search.pl`, {
      params: {
        search_terms: query,
        search_simple: 1,
        action: 'process',
        json: 1,
        page,
        page_size: 20,
        fields: 'product_name,brands,code,nutriments',
      },
      timeout: 8000,
    });
    logger.debug('OFF search: done', { query, status, ms: Date.now() - start });
    const products: OFFProduct[] = data.products || [];
    return products.map(mapOFFProduct).filter((p): p is NonNullable<typeof p> => p !== null);
  } catch (err: unknown) {
    logger.warn('OFF search: request failed', {
      query,
      ms: Date.now() - start,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function lookupBarcodeOFF(barcode: string): Promise<Omit<Food, 'id' | 'created_at' | 'contributor_id'> | null> {
  logger.debug('OFF barcode lookup: start', { barcode });
  const start = Date.now();
  try {
    const { data, status } = await axios.get(`${BASE_URL}/api/v0/product/${barcode}.json`, {
      params: { fields: 'product_name,brands,code,nutriments' },
      timeout: 8000,
    });
    logger.debug('OFF barcode lookup: done', { barcode, status, ms: Date.now() - start, found: data.status === 1 });
    if (data.status !== 1 || !data.product) return null;
    return mapOFFProduct(data.product);
  } catch (err: unknown) {
    logger.warn('OFF barcode lookup: request failed', {
      barcode,
      ms: Date.now() - start,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

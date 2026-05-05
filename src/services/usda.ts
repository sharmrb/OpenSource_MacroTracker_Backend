import axios from 'axios';
import { Food } from '../types';
import { logger } from '../utils/logger';

const BASE_URL = 'https://api.nal.usda.gov/fdc/v1';
const API_KEY = process.env.USDA_API_KEY || 'DEMO_KEY';

interface USDAFood {
  fdcId: number;
  description: string;
  brandOwner?: string;
  gtinUpc?: string;
  foodNutrients: Array<{
    nutrientId: number;
    nutrientName: string;
    value: number;
  }>;
}

// USDA nutrient IDs we care about
const NUTRIENT_IDS = {
  calories: 1008,    // Energy (kcal)
  protein: 1003,     // Protein
  carbs: 1005,       // Carbohydrate, by difference
  fat: 1004,         // Total lipid (fat)
  fiber: 1079,       // Fiber, total dietary
  sugar: 2000,       // Sugars, total
  sodium: 1093,      // Sodium
};

function getNutrientValue(nutrients: USDAFood['foodNutrients'], id: number): number {
  return nutrients.find((n) => n.nutrientId === id)?.value ?? 0;
}

function mapUSDAFood(food: USDAFood): Omit<Food, 'id' | 'created_at' | 'contributor_id'> {
  const n = food.foodNutrients;
  return {
    name: food.description,
    brand: food.brandOwner || undefined,
    barcode: food.gtinUpc || undefined,
    calories_per_100g: getNutrientValue(n, NUTRIENT_IDS.calories),
    protein_per_100g: getNutrientValue(n, NUTRIENT_IDS.protein),
    carbs_per_100g: getNutrientValue(n, NUTRIENT_IDS.carbs),
    fat_per_100g: getNutrientValue(n, NUTRIENT_IDS.fat),
    fiber_per_100g: getNutrientValue(n, NUTRIENT_IDS.fiber) || undefined,
    sugar_per_100g: getNutrientValue(n, NUTRIENT_IDS.sugar) || undefined,
    sodium_per_100mg: getNutrientValue(n, NUTRIENT_IDS.sodium) || undefined,
    source: 'usda',
    verified: true,
  };
}

export async function searchUSDA(query: string, pageNumber = 1): Promise<Omit<Food, 'id' | 'created_at' | 'contributor_id'>[]> {
  logger.debug('USDA search: start', { query, pageNumber });
  const start = Date.now();
  try {
    const { data, status } = await axios.post(
      `${BASE_URL}/foods/search`,
      {
        query,
        dataType: ['Survey (FNDDS)', 'Foundation', 'SR Legacy'],
        pageSize: 20,
        pageNumber,
      },
      {
        params: { api_key: API_KEY },
        timeout: 8000,
      }
    );
    logger.debug('USDA search: done', { query, status, ms: Date.now() - start });
    const foods: USDAFood[] = data.foods || [];
    return foods.map(mapUSDAFood);
  } catch (err: unknown) {
    logger.warn('USDA search: request failed', {
      query,
      ms: Date.now() - start,
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

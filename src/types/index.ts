export interface User {
  id: string;
  email: string;
  username: string;
  password_hash: string;
  created_at: Date;
  updated_at: Date;
}

export interface UserGoals {
  user_id: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  updated_at: Date;
}

export interface Food {
  id: string;
  name: string;
  brand?: string;
  barcode?: string;
  // per 100g
  calories_per_100g: number;
  protein_per_100g: number;
  carbs_per_100g: number;
  fat_per_100g: number;
  fiber_per_100g?: number;
  sugar_per_100g?: number;
  sodium_per_100mg?: number;
  source: 'openfoodfacts' | 'usda' | 'user';
  verified: boolean;
  contributor_id?: string;
  created_at: Date;
}

export interface FoodLog {
  id: string;
  user_id: string;
  food_id: string;
  meal_type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  serving_g: number;
  logged_at: Date;
  // computed fields joined from foods
  food?: Food;
}

export interface DailySummary {
  date: string;
  total_calories: number;
  total_protein_g: number;
  total_carbs_g: number;
  total_fat_g: number;
  entries: number;
}

// Express request augmentation
import { Request } from 'express';
export interface AuthRequest extends Request {
  userId?: string;
}

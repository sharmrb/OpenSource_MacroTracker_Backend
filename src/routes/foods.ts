import { Router } from 'express';
import { body, param } from 'express-validator';
import { searchFoods, lookupBarcode, contributeFood, getFood } from '../controllers/foodController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// Search foods — public
router.get('/search', searchFoods);

// Barcode lookup — public
router.get('/barcode/:barcode', param('barcode').isAlphanumeric(), validate, lookupBarcode);

// Get single food by ID — public
router.get('/:id', getFood);

// Contribute a new food — requires auth
router.post(
  '/contribute',
  authenticate,
  [
    body('name').notEmpty().trim(),
    body('calories_per_100g').isFloat({ min: 0 }),
    body('protein_per_100g').isFloat({ min: 0 }),
    body('carbs_per_100g').isFloat({ min: 0 }),
    body('fat_per_100g').isFloat({ min: 0 }),
  ],
  validate,
  contributeFood
);

export default router;

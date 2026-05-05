import { Router } from 'express';
import { body } from 'express-validator';
import { getProfile, updateGoals } from '../controllers/profileController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

router.use(authenticate);

router.get('/', getProfile);

router.put(
  '/goals',
  [
    body('calories').isInt({ min: 500, max: 10000 }),
    body('protein_g').isInt({ min: 0, max: 1000 }),
    body('carbs_g').isInt({ min: 0, max: 2000 }),
    body('fat_g').isInt({ min: 0, max: 1000 }),
  ],
  validate,
  updateGoals
);

export default router;

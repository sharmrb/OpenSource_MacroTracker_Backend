import { Router } from 'express';
import { body, param } from 'express-validator';
import { addLog, getLogs, deleteLog, getHistory, exportLogs } from '../controllers/logController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

// All log routes require authentication
router.use(authenticate);

router.get('/export', exportLogs);

router.get('/', getLogs);

router.post(
  '/',
  [
    body('food_id').isUUID(),
    body('meal_type').isIn(['breakfast', 'lunch', 'dinner', 'snack']),
    body('serving_g').isFloat({ min: 1 }),
  ],
  validate,
  addLog
);

router.delete('/:id', param('id').isUUID(), validate, deleteLog);

router.get('/history', getHistory);

export default router;

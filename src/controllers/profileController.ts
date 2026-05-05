import { Response } from 'express';
import { pool } from '../db/pool';
import { AuthRequest } from '../types';

export async function getProfile(req: AuthRequest, res: Response): Promise<void> {
  const result = await pool.query(
    `SELECT u.id, u.email, u.username, u.created_at,
            g.calories, g.protein_g, g.carbs_g, g.fat_g, g.updated_at AS goals_updated_at
     FROM users u
     LEFT JOIN user_goals g ON g.user_id = u.id
     WHERE u.id = $1`,
    [req.userId]
  );

  if (!result.rows[0]) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const logsResult = await pool.query(
    `SELECT logged_at::date AS day
     FROM food_logs
     WHERE user_id = $1 AND logged_at::date <= CURRENT_DATE
     GROUP BY logged_at::date
     ORDER BY day DESC
     LIMIT 90`,
    [req.userId]
  );

  const loggedDays = new Set<string>(
    logsResult.rows.map((r: { day: Date }) => {
      const d = new Date(r.day);
      return d.toISOString().slice(0, 10);
    })
  );

  let streak = 0;
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);

  while (true) {
    const key = cursor.toISOString().slice(0, 10);
    if (!loggedDays.has(key)) break;
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  res.json({ profile: { ...result.rows[0], streak } });
}

export async function updateGoals(req: AuthRequest, res: Response): Promise<void> {
  const { calories, protein_g, carbs_g, fat_g } = req.body;

  const result = await pool.query(
    `INSERT INTO user_goals (user_id, calories, protein_g, carbs_g, fat_g)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id) DO UPDATE SET
       calories = EXCLUDED.calories,
       protein_g = EXCLUDED.protein_g,
       carbs_g = EXCLUDED.carbs_g,
       fat_g = EXCLUDED.fat_g,
       updated_at = NOW()
     RETURNING *`,
    [req.userId, calories, protein_g, carbs_g, fat_g]
  );

  res.json({ goals: result.rows[0] });
}

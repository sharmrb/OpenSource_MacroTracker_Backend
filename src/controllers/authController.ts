import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pool';
import { logger } from '../utils/logger';

export async function register(req: Request, res: Response): Promise<void> {
  const { email, username, password } = req.body;

  const hash = await bcrypt.hash(password, 12);

  try {
    const result = await pool.query(
      `INSERT INTO users (email, username, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, email, username, created_at`,
      [email.toLowerCase(), username, hash]
    );

    const user = result.rows[0];

    // Create default goals for the new user
    await pool.query(
      `INSERT INTO user_goals (user_id) VALUES ($1)`,
      [user.id]
    );

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET!, {
      expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as `${number}${'s'|'m'|'h'|'d'}`,
    });

    logger.info('user registered', { email: user.email });

    res.status(201).json({ token, user: { id: user.id, email: user.email, username: user.username } });
  } catch (err: unknown) {
    if (err instanceof Error && 'code' in err && (err as NodeJS.ErrnoException).code === '23505') {
      res.status(409).json({ error: 'Email or username already taken' });
      return;
    }
    throw err;
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body;

  const result = await pool.query(
    `SELECT id, email, username, password_hash FROM users WHERE email = $1`,
    [email.toLowerCase()]
  );

  const user = result.rows[0];
  if (!user) {
    logger.warn('login failed: user not found', { email: email.toLowerCase() });
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    logger.warn('login failed: wrong password', { email: email.toLowerCase() });
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  logger.info('login success', { email: user.email });

  const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET!, {
    expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as `${number}${'s'|'m'|'h'|'d'}`,
  });

  res.json({ token, user: { id: user.id, email: user.email, username: user.username } });
}

export async function me(req: Request, res: Response): Promise<void> {
  const userId = (req as import('../types').AuthRequest).userId;

  const result = await pool.query(
    `SELECT u.id, u.email, u.username, u.created_at,
            g.calories, g.protein_g, g.carbs_g, g.fat_g
     FROM users u
     LEFT JOIN user_goals g ON g.user_id = u.id
     WHERE u.id = $1`,
    [userId]
  );

  if (!result.rows[0]) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  res.json(result.rows[0]);
}

import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { AuthRequest } from '../types';

let reqCounter = 0;

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const id    = (++reqCounter).toString().padStart(6, '0');
  const start = Date.now();
  // Attach short correlation ID so controller logs can reference it
  (req as AuthRequest & { reqId: string }).reqId = id;

  logger.info(`→ ${req.method} ${req.path}`, {
    reqId:     id,
    ip:        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ?? req.ip,
    ua:        req.get('user-agent')?.slice(0, 80) ?? '',
    ...(req.query && Object.keys(req.query).length ? { query: req.query } : {}),
  });

  res.on('finish', () => {
    const ms  = Date.now() - start;
    const uid = (req as AuthRequest).userId;
    const lvl = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
    logger[lvl](`← ${req.method} ${req.path} ${res.statusCode}`, {
      reqId:    id,
      status:   res.statusCode,
      ms,
      ...(uid ? { userId: uid.slice(0, 8) + '…' } : {}),
    });
  });

  next();
}

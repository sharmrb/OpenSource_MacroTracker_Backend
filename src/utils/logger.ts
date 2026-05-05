// Lightweight structured logger — no dependencies
// Dev: colored human-readable output to stdout/stderr
// Prod: JSON lines to stdout/stderr (parseable by any log aggregator)

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVELS: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

const isDev = process.env.NODE_ENV !== 'production';
const minLevel = (process.env.LOG_LEVEL ?? (isDev ? 'debug' : 'info')) as LogLevel;

const COLORS: Record<LogLevel, string> = {
  debug: '\x1b[36m',
  info:  '\x1b[32m',
  warn:  '\x1b[33m',
  error: '\x1b[31m',
};
const RESET = '\x1b[0m';
const DIM   = '\x1b[2m';

function emit(level: LogLevel, message: string, data?: Record<string, unknown>): void {
  if (LEVELS[level] < LEVELS[minLevel]) return;

  if (isDev) {
    const time  = new Date().toISOString().slice(11, 23);
    const label = level.toUpperCase().padEnd(5);
    const extra = data ? `\n  ${JSON.stringify(data, null, 2).replace(/\n/g, '\n  ')}` : '';
    const line  = `${DIM}${time}${RESET} ${COLORS[level]}${label}${RESET} ${message}${extra}`;
    level === 'error' || level === 'warn' ? console.error(line) : console.log(line);
  } else {
    const entry = JSON.stringify({ level, ts: new Date().toISOString(), msg: message, ...data });
    level === 'error' || level === 'warn' ? console.error(entry) : console.log(entry);
  }
}

export const logger = {
  debug: (msg: string, data?: Record<string, unknown>) => emit('debug', msg, data),
  info:  (msg: string, data?: Record<string, unknown>) => emit('info',  msg, data),
  warn:  (msg: string, data?: Record<string, unknown>) => emit('warn',  msg, data),
  error: (msg: string, data?: Record<string, unknown>) => emit('error', msg, data),
};

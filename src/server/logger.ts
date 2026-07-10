/**
 * Minimal structured logger (PRD §6 allows "Pino or built-in").
 * JSON lines in production for log aggregation; pretty in dev.
 * Never log PII payloads — callers pass ids and safe metadata only.
 */
import { isProd } from './env'

type Level = 'debug' | 'info' | 'warn' | 'error'

function write(level: Level, msg: string, meta?: Record<string, unknown>) {
  const entry = { level, msg, time: new Date().toISOString(), ...meta }
  const line = isProd ? JSON.stringify(entry) : `[${level.toUpperCase()}] ${msg}${meta ? ' ' + JSON.stringify(meta) : ''}`
  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.log(line)
}

export const logger = {
  debug: (msg: string, meta?: Record<string, unknown>) => { if (!isProd) write('debug', msg, meta) },
  info: (msg: string, meta?: Record<string, unknown>) => write('info', msg, meta),
  warn: (msg: string, meta?: Record<string, unknown>) => write('warn', msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => write('error', msg, meta),
}

import { NextRequest, NextResponse } from 'next/server'
import { ZodError, type ZodTypeAny, type infer as ZodInfer } from 'zod'
import { randomUUID } from 'node:crypto'
import { ApiError } from './errors'
import { logger } from './logger'

/**
 * Consistent response envelope (PRD §14):
 *   200: { ok: true, data }
 *   4xx/5xx: { ok: false, error: { code, message, details? } }
 * Every response carries an x-request-id for correlation (PRD §23:
 * "All errors logged with correlation ID for debugging").
 */

export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ ok: true, data }, init)
}

type Handler<Ctx> = (req: NextRequest, ctx: Ctx) => Promise<NextResponse>

export function handler<Ctx = { params: Promise<Record<string, string>> }>(fn: Handler<Ctx>): Handler<Ctx> {
  return async (req, ctx) => {
    const requestId = req.headers.get('x-request-id') ?? randomUUID()
    try {
      const res = await fn(req, ctx)
      res.headers.set('x-request-id', requestId)
      return res
    } catch (e) {
      const res = errorResponse(e, requestId, req)
      res.headers.set('x-request-id', requestId)
      return res
    }
  }
}

function errorResponse(e: unknown, requestId: string, req: NextRequest): NextResponse {
  if (e instanceof ApiError) {
    if (e.status >= 500) logger.error(e.message, { requestId, path: req.nextUrl.pathname, code: e.code })
    return NextResponse.json(
      { ok: false, error: { code: e.code, message: e.message, details: e.details ?? undefined } },
      { status: e.status },
    )
  }
  if (e instanceof ZodError) {
    const details = e.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    return NextResponse.json(
      { ok: false, error: { code: 'VALIDATION_ERROR', message: details[0]?.message ?? 'Invalid input', details } },
      { status: 422 },
    )
  }
  logger.error('Unhandled API error', {
    requestId,
    path: req.nextUrl.pathname,
    error: e instanceof Error ? e.message : String(e),
    stack: e instanceof Error ? e.stack?.split('\n').slice(0, 4).join(' | ') : undefined,
  })
  return NextResponse.json(
    { ok: false, error: { code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.', requestId } },
    { status: 500 },
  )
}

/** Parse + validate a JSON body against a schema; throws ZodError / ApiError. */
export async function parseBody<S extends ZodTypeAny>(req: NextRequest, schema: S): Promise<ZodInfer<S>> {
  let json: unknown
  try {
    json = await req.json()
  } catch {
    throw ApiError.badRequest('Request body must be valid JSON.')
  }
  return schema.parse(json)
}

/** Parse query string (supports repeated keys as arrays) against a schema. */
export function parseQuery<S extends ZodTypeAny>(req: NextRequest, schema: S): ZodInfer<S> {
  const raw: Record<string, string | string[]> = {}
  for (const key of new Set(req.nextUrl.searchParams.keys())) {
    const all = req.nextUrl.searchParams.getAll(key)
    raw[key] = all.length > 1 ? all : all[0]!
  }
  return schema.parse(raw)
}

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for')
  if (fwd) {
    const parts = fwd.split(',').map((s) => s.trim()).filter(Boolean)
    // Prefer the rightmost hop. A client-supplied prefix cannot rotate the bucket
    // when a trusted proxy appends the real address.
    if (parts.length > 0) return parts[parts.length - 1]!
  }
  return req.headers.get('x-real-ip') ?? 'unknown'
}

/**
 * Typed API errors with stable machine codes (PRD §14: "errors with codes",
 * e.g. 409 Duplicate Application, 403 Not Verified).
 */
export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_VERIFIED'
  | 'NOT_FOUND'
  | 'DUPLICATE_APPLICATION'
  | 'JOB_NOT_OPEN'
  | 'CONFLICT'
  | 'STALE_UPDATE'
  | 'RATE_LIMITED'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_FILE'
  | 'SUSPENDED'
  | 'INTERNAL'

const STATUS: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  VALIDATION_ERROR: 422,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_VERIFIED: 403,
  NOT_FOUND: 404,
  DUPLICATE_APPLICATION: 409,
  JOB_NOT_OPEN: 409,
  CONFLICT: 409,
  STALE_UPDATE: 409,
  RATE_LIMITED: 429,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_FILE: 415,
  SUSPENDED: 403,
  INTERNAL: 500,
}

export class ApiError extends Error {
  readonly code: ErrorCode
  readonly status: number
  readonly details?: unknown

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message)
    this.code = code
    this.status = STATUS[code]
    this.details = details
  }

  static badRequest(message: string, details?: unknown) { return new ApiError('BAD_REQUEST', message, details) }
  static unauthorized(message = 'Please sign in to continue.') { return new ApiError('UNAUTHORIZED', message) }
  static forbidden(message = 'You don’t have access to this.') { return new ApiError('FORBIDDEN', message) }
  static notFound(message = 'Not found.') { return new ApiError('NOT_FOUND', message) }
  static conflict(message: string) { return new ApiError('CONFLICT', message) }
  static rateLimited(message = 'Too many requests. Please try again in a bit.') { return new ApiError('RATE_LIMITED', message) }
}

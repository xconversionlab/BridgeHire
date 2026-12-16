/**
 * Typed fetch wrapper for the JSON envelope { ok, data } / { ok, error }.
 * Throws ApiClientError on non-ok so React Query surfaces it uniformly.
 */
export class ApiClientError extends Error {
  code: string
  status: number
  details?: unknown
  constructor(message: string, code: string, status: number, details?: unknown) {
    super(message)
    this.code = code
    this.status = status
    this.details = details
  }
}

async function request<T>(method: string, path: string, body?: unknown, isForm = false): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: isForm ? undefined : body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: isForm ? (body as FormData) : body !== undefined ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  })
  const contentType = res.headers.get('content-type') ?? ''
  if (!contentType.includes('application/json')) {
    if (!res.ok) throw new ApiClientError('Request failed', 'HTTP_ERROR', res.status)
    // non-JSON success (file download handled elsewhere)
    return undefined as T
  }
  const json = await res.json()
  if (!res.ok || json.ok === false) {
    const err = json.error ?? {}
    throw new ApiClientError(err.message ?? 'Something went wrong', err.code ?? 'UNKNOWN', res.status, err.details)
  }
  return json.data as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
  upload: <T>(path: string, form: FormData) => request<T>('POST', path, form, true),
}

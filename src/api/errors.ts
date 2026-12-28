type Fields = Record<string, unknown>

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const sessionCodes = new Set([
  'authentication_required',
  'session_invalid',
  'session_expired',
  'session_inactive',
  'session_replaced',
])

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: Fields
  readonly retryAfter: number | null

  constructor(status: number, code: string, message: string, fields: Fields = {}, retryAfter: number | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
    this.retryAfter = retryAfter
  }

  get requiresLogin() {
    return this.status === 403 && sessionCodes.has(this.code)
  }

  static fromResponse(response: Response, payload: unknown) {
    const data = isObject(payload) ? payload : {}
    const { status } = response
    const retry = response.headers.get('Retry-After')
    const fields = isObject(data.errors) ? data.errors : status === 400 ? data : {}
    return new ApiError(
      status,
      typeof data.code === 'string' ? data.code : 'http_error',
      typeof data.detail === 'string' ? data.detail : 'La requête a échoué (HTTP ' + status + ').',
      fields,
      retry && /^\d+$/.test(retry) ? Number(retry) : null,
    )
  }
}

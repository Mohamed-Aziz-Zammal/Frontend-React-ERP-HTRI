import { ApiError } from './errors.ts'

type SessionListener = (error: ApiError) => void
const listeners = new Set<SessionListener>()

export function onSessionRejection(listener: SessionListener) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

type Options = { signal?: AbortSignal } & (
  | { method?: 'GET'; body?: never }
  | { method: 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown }
)

function csrfCookie() {
  return document.cookie.split(';').map(part => part.trim())
    .find(part => part.startsWith('csrftoken='))?.slice('csrftoken='.length)
}

let pendingCsrf: Promise<void> | undefined

async function csrfToken() {
  // Django rotates the cookie on login, including logins in another tab.
  const existing = csrfCookie()
  if (existing) return existing

  // Each caller can cancel its own write without cancelling the shared bootstrap.
  pendingCsrf ??= apiRequest<void>('auth/csrf/').finally(() => {
    pendingCsrf = undefined
  })
  await pendingCsrf
  const token = csrfCookie()
  if (!token) {
    throw new ApiError(0, 'csrf_missing', 'Veuillez autoriser les cookies et réessayer.')
  }
  return token
}

export async function apiRequest<T>(path: string, options: Options = {}): Promise<T> {
  const route = path.split('?', 1)[0]
  if (!/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\/$/.test(route) || path.includes('#')) {
    throw new TypeError('Chemin API invalide.')
  }

  const { method = 'GET', signal } = options
  // Never deliver a late response to the next account's subscriber.
  const observers = route === 'me/' || route.startsWith('auth/') && route !== 'auth/activity/'
    ? [] : [...listeners]
  signal?.throwIfAborted()
  const headers = new Headers({ Accept: 'application/json' })
  const body = JSON.stringify(options.body)
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (method !== 'GET') headers.set('X-CSRFToken', await csrfToken())
  signal?.throwIfAborted()

  let response: Response
  let text: string
  try {
    response = await fetch('/api/v1/' + path, {
      method, signal, headers, body, credentials: 'same-origin', mode: 'same-origin', redirect: 'error',
    })
    text = await response.text()
  } catch (error) {
    if (signal?.aborted || (error instanceof Error && error.name === 'AbortError')) throw error
    throw new ApiError(0, 'network_error', 'Impossible de joindre le serveur. Veuillez réessayer.')
  }

  if (response.status === 204) return undefined as T
  let payload: unknown
  try {
    payload = JSON.parse(text)
  } catch {
    if (response.ok) {
      throw new ApiError(response.status, 'invalid_response', 'Réponse inattendue du serveur.')
    }
  }
  // Never replay a write automatically, even after a CSRF failure.
  if (!response.ok) {
    const error = ApiError.fromResponse(response, payload)
    if (error.requiresLogin && !signal?.aborted) {
      for (const observer of observers) {
        if (listeners.has(observer)) observer(error)
      }
    }
    throw error
  }
  return payload as T
}

import { apiRequest } from '../api/client.ts'
import { ApiError } from '../api/errors.ts'
import { businessRoles, type Credentials, type CurrentUser } from './auth.types.ts'

function invalidResponse() {
  return new ApiError(200, 'invalid_response', 'Réponse d’authentification inattendue.')
}

export async function getCurrentUser(signal: AbortSignal): Promise<CurrentUser> {
  const data = await apiRequest<Record<string, unknown>>('me/', { signal })
  if (!data || typeof data.id !== 'number' || !Number.isSafeInteger(data.id) ||
      typeof data.username !== 'string' || typeof data.full_name !== 'string' ||
      typeof data.is_superuser !== 'boolean' || !Array.isArray(data.roles) ||
      !data.roles.every(role => typeof role === 'string')) {
    throw invalidResponse()
  }

  // Django also returns technical groups. Only business roles drive navigation.
  const { id, username, full_name, is_superuser, roles } = data
  return { id, username, full_name, is_superuser, roles: businessRoles.filter(role => roles.includes(role)) }
}

export async function signIn({ email, password }: Credentials, signal: AbortSignal) {
  const result = await apiRequest<{ authenticated: boolean; csrfToken: string }>('auth/login/', {
    method: 'POST', body: { email: email.trim(), password }, signal,
  })
  // The API client reads Django's rotated cookie before each subsequent write.
  if (result?.authenticated !== true || typeof result.csrfToken !== 'string' || !result.csrfToken) {
    throw invalidResponse()
  }
}

export async function signOut(signal: AbortSignal) {
  const result = await apiRequest<unknown>('auth/logout/', { method: 'POST', signal })
  if (result !== undefined) throw invalidResponse()
}

export async function recordActivity(signal: AbortSignal) {
  const result = await apiRequest<unknown>('auth/activity/', { method: 'POST', signal })
  if (result !== undefined) throw invalidResponse()
}

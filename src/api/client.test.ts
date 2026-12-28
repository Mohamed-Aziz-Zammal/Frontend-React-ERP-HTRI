import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiRequest } from './client.ts'

const request = vi.fn<typeof fetch>()
const noContent = () => new Response(null, { status: 204 })

beforeEach(() => {
  request.mockReset()
  vi.stubGlobal('document', { cookie: '' })
  vi.stubGlobal('fetch', request)
})

afterEach(() => vi.unstubAllGlobals())

it('reads paginated resources using same-origin cookies without CSRF bootstrap', async () => {
  request.mockResolvedValueOnce(Response.json({ results: [] }))
  expect(await apiRequest('operations/?page=2')).toEqual({ results: [] })
  expect(request).toHaveBeenCalledExactlyOnceWith('/api/v1/operations/?page=2',
    expect.objectContaining({ method: 'GET', credentials: 'same-origin', mode: 'same-origin' }))
})

it.each(['https://example.test/', '//external/', '../admin/', 'a/%2e%2e/', '/api/v1/me/'])(
  'rejects paths outside the relative endpoint format %s', async path => {
    await expect(apiRequest(path, { method: 'POST' })).rejects.toThrow(TypeError)
    expect(request).not.toHaveBeenCalled()
  },
)

it('shares one bootstrap and reads the rotated cookie on later requests', async () => {
  request.mockImplementationOnce(async () => {
    document.cookie = 'other=123; csrftoken=first'
    return Response.json({ csrfToken: 'masked' })
  }).mockImplementation(async () => noContent())
  await Promise.all(['POST', 'PUT'].map(method =>
    apiRequest('operations/', { method: method as 'POST' | 'PUT', body: { test: true } })))
  document.cookie = 'csrftoken=next'
  await apiRequest('operations/1/', { method: 'PATCH' })
  expect(await apiRequest<void>('auth/logout/', { method: 'POST' })).toBeUndefined()
  await apiRequest('operations/1/', { method: 'DELETE' })
  expect(request.mock.calls[0][0]).toBe('/api/v1/auth/csrf/')
  expect(request.mock.calls.slice(1).map(([, init]) => new Headers(init?.headers).get('X-CSRFToken')))
    .toEqual(['first', 'first', 'next', 'next', 'next'])
  expect(request.mock.calls[1][1]?.body).toBe('{"test":true}')
})

it('blocks writes without the cookie and allows a fresh bootstrap', async () => {
  request.mockResolvedValueOnce(Response.json({ csrfToken: 'masked' }))
  await expect(apiRequest('auth/login/', { method: 'POST' })).rejects.toMatchObject({ code: 'csrf_missing' })
  expect(request).toHaveBeenCalledTimes(1)
  request.mockRejectedValueOnce(new TypeError())
  await expect(apiRequest('auth/login/', { method: 'POST' })).rejects.toMatchObject({ code: 'network_error' })
  expect(request).toHaveBeenCalledTimes(2)
})

it.each(['session_inactive', 'session_replaced', 'session_expired', 'authentication_required',
  'session_invalid', 'permission_denied', 'csrf_failed'])('classifies %s without replay', async code => {
  document.cookie = 'csrftoken=current'
  request.mockResolvedValueOnce(Response.json({ code }, { status: 403 }))
  await expect(apiRequest('auth/activity/', { method: 'POST' })).rejects.toMatchObject({
    status: 403, code, requiresLogin: !['permission_denied', 'csrf_failed'].includes(code),
  })
  expect(request).toHaveBeenCalledTimes(1)
})

it('preserves nested and direct field errors', async () => {
  const fields = { email: ['Adresse invalide'], non_field_errors: ['Erreur'] }
  for (const data of [fields, { code: 'validation_error', errors: fields }]) {
    request.mockResolvedValueOnce(Response.json(data, { status: 400 }))
    await expect(apiRequest('me/')).rejects.toMatchObject({ status: 400, fields })
  }
})

it('preserves Retry-After in seconds', async () => {
  request.mockResolvedValueOnce(Response.json({ code: 'throttled' },
    { status: 429, headers: { 'Retry-After': '60' } }))
  await expect(apiRequest('me/')).rejects.toMatchObject({ status: 429, retryAfter: 60 })
})

it('handles non-JSON responses without exposing HTML', async () => {
  request.mockResolvedValueOnce(new Response('<html>'))
  await expect(apiRequest('me/')).rejects.toMatchObject({ code: 'invalid_response' })
  request.mockResolvedValueOnce(new Response('<html>', { status: 404 }))
  await expect(apiRequest('me/')).rejects.toMatchObject({ status: 404, code: 'http_error' })
})

it('keeps cancellation distinct from network failure', async () => {
  await expect(apiRequest('me/', { signal: AbortSignal.abort() })).rejects.toMatchObject({ name: 'AbortError' })
  expect(request).not.toHaveBeenCalled()
})

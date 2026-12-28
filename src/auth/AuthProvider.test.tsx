// @vitest-environment jsdom
import { StrictMode, type ReactNode } from 'react'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthProvider.tsx'
import { useAuth } from './useAuth.ts'

const request = vi.fn<typeof fetch>()
const profile = {
  id: 7, username: 'DEMO-AZIZ-react', full_name: '', is_superuser: false,
  roles: ['planner', 'dispatcher', 'DEMO-AZIZ-tech'],
}
const credentials = { email: ' DEMO-AZIZ-react@example.test ', password: ' DEMO-AZIZ-test ' }
const denied = (code = 'authentication_required') => Response.json({ code }, { status: 403 })
const success = () => Response.json({ authenticated: true, csrfToken: 'masked' })
const mount = () => renderHook(useAuth, { wrapper: AuthProvider }).result

beforeEach(() => {
  request.mockReset()
  vi.stubGlobal('fetch', request)
  document.cookie = 'csrftoken=initial'
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('restores a session under StrictMode and filters technical groups', async () => {
  request.mockImplementation(async () => Response.json(profile))
  const { result } = renderHook(useAuth, {
    wrapper: ({ children }: { children: ReactNode }) =>
      <StrictMode><AuthProvider>{children}</AuthProvider></StrictMode>,
  })
  expect(result.current.status).toBe('checking')
  await waitFor(() => expect(result.current.status).toBe('authenticated'))
  expect(result.current.user).toEqual({ ...profile, roles: ['planner', 'dispatcher'] })
  expect(request).toHaveBeenCalledTimes(1)
  expect(request.mock.calls.every(([url]) => url === '/api/v1/me/')).toBe(true)
})

it.each([false, true])('preserves roleless users with superuser=%s', async is_superuser => {
  request.mockResolvedValueOnce(Response.json({ ...profile, is_superuser, roles: ['DEMO-AZIZ-tech'] }))
  const auth = mount()
  await waitFor(() => expect(auth.current.user).toMatchObject({ roles: [], is_superuser }))
})

it('logs in with only email and unmodified password, reads me, then logs out', async () => {
  request.mockResolvedValueOnce(denied()).mockImplementationOnce(async () => {
    document.cookie = 'csrftoken=rotated'
    return success()
  }).mockResolvedValueOnce(Response.json(profile)).mockResolvedValueOnce(new Response(null, { status: 204 }))
  const auth = mount()
  await waitFor(() => expect(auth.current.status).toBe('anonymous'))
  expect(auth.current.error).toBeNull()
  await act(async () => { expect(await auth.current.login(credentials)).toBe(true) })
  expect(auth.current.user?.id).toBe(7)
  expect(JSON.parse(String(request.mock.calls[1][1]?.body))).toEqual({
    email: credentials.email.trim(), password: credentials.password,
  })
  await act(async () => { expect(await auth.current.logout()).toBe(true) })
  expect(auth.current).toMatchObject({ status: 'anonymous', user: null, pending: null })
  expect(request.mock.calls.map(([url]) => url)).toEqual([
    '/api/v1/me/', '/api/v1/auth/login/', '/api/v1/me/', '/api/v1/auth/logout/',
  ])
  expect(new Headers(request.mock.calls[3][1]?.headers).get('X-CSRFToken')).toBe('rotated')
})

it('retains the existing account if login is rejected', async () => {
  request.mockResolvedValueOnce(Response.json(profile))
    .mockResolvedValueOnce(Response.json({ code: 'invalid_credentials' }, { status: 400 }))
  const auth = mount()
  await waitFor(() => expect(auth.current.status).toBe('authenticated'))
  await act(async () => { expect(await auth.current.login(credentials)).toBe(false) })
  expect(auth.current.error?.code).toBe('invalid_credentials')
  expect(auth.current.user?.id).toBe(7)
})

it('hides the previous account on profile failure and retries only me', async () => {
  request.mockResolvedValueOnce(Response.json(profile)).mockResolvedValueOnce(success())
    .mockRejectedValueOnce(new TypeError()).mockResolvedValueOnce(Response.json({ ...profile, id: 8 }))
  const auth = mount()
  await waitFor(() => expect(auth.current.status).toBe('authenticated'))
  await act(async () => { await auth.current.login(credentials) })
  expect(auth.current).toMatchObject({ status: 'unavailable', user: null, error: { code: 'network_error' } })
  await act(async () => { await auth.current.refresh() })
  expect(auth.current.user?.id).toBe(8)
  expect(request.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1)
})

it('does not claim a successful logout after CSRF rejection', async () => {
  request.mockResolvedValueOnce(Response.json(profile)).mockResolvedValueOnce(denied('csrf_failed'))
  const auth = mount()
  await waitFor(() => expect(auth.current.status).toBe('authenticated'))
  await act(async () => { expect(await auth.current.logout()).toBe(false) })
  expect(auth.current).toMatchObject({ status: 'authenticated', error: { code: 'csrf_failed' } })
})

it('ignores late profile responses after logout and blocks concurrent writes', async () => {
  let resolve!: (response: Response) => void
  const late = new Promise<Response>(done => { resolve = done })
  request.mockReturnValueOnce(late).mockResolvedValueOnce(new Response(null, { status: 204 }))
  const auth = mount()
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1))
  await act(async () => {
    const first = auth.current.logout()
    expect(await auth.current.login(credentials)).toBe(false)
    expect(await first).toBe(true)
  })
  expect(request.mock.calls[0][1]?.signal?.aborted).toBe(true)
  await act(async () => { resolve(Response.json(profile)) })
  expect(auth.current.status).toBe('anonymous')
  expect(request).toHaveBeenCalledTimes(2)
})

it.each(['session_replaced', 'session_inactive', 'session_invalid', 'session_expired'])(
  'reports %s when the session is lost', async code => {
    request.mockResolvedValueOnce(Response.json(profile)).mockResolvedValueOnce(denied(code))
    const auth = mount()
    await waitFor(() => expect(auth.current.status).toBe('authenticated'))
    await act(async () => { await auth.current.refresh() })
    expect(auth.current).toMatchObject({ status: 'anonymous', user: null, error: { code } })
  },
)

it('rejects malformed privilege data', async () => {
  request.mockResolvedValueOnce(Response.json({ ...profile, is_superuser: 'false' }))
  const auth = mount()
  await waitFor(() => expect(auth.current.status).toBe('unavailable'))
  expect(auth.current.user).toBeNull()
  expect(auth.current.error?.code).toBe('invalid_response')
})

it('cancels the initial read on unmount', async () => {
  request.mockImplementationOnce(() => new Promise(() => {}))
  const { unmount } = renderHook(useAuth, { wrapper: AuthProvider })
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1))
  unmount()
  expect(request.mock.calls[0][1]?.signal?.aborted).toBe(true)
})

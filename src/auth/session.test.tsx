// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiRequest } from '../api/client'
import { ApiError } from '../api/errors'
import { AuthProvider } from './AuthProvider'
import { useAuth } from './useAuth'
import { activitySender } from './useSessionActivity'
import { changeSession } from './sessionTabs'

const profile = { id: 1, username: 'DEMO-AZIZ-test', full_name: '', roles: ['planner'], is_superuser: false }
const request = vi.fn<typeof fetch>()
const denied = (code: string) => Response.json({ code }, { status: 403 })

beforeEach(() => {
  request.mockReset()
  vi.stubGlobal('fetch', request)
  document.cookie = 'csrftoken=test'
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function mount() {
  request.mockResolvedValueOnce(Response.json(profile))
  const hook = renderHook(useAuth, { wrapper: AuthProvider })
  await waitFor(() => expect(hook.result.current.status).toBe('authenticated'))
  return hook
}

it('sends immediately, throttles edits and sends nothing on timers alone', async () => {
  vi.useFakeTimers()
  const send = vi.fn().mockResolvedValue(undefined)
  const track = activitySender(send, vi.fn())
  await track('edit')
  await track('navigation')
  vi.advanceTimersByTime(5000)
  await track('edit')
  expect(send).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(55000)
  expect(send).toHaveBeenCalledTimes(1)
  await track('edit')
  expect(send).toHaveBeenCalledTimes(2)
  vi.advanceTimersByTime(30 * 60_000)
  expect(send).toHaveBeenCalledTimes(2)
})

it('respects Retry-After without replaying a throttled POST', async () => {
  vi.useFakeTimers()
  const send = vi.fn().mockRejectedValueOnce(new ApiError(429, 'throttled', 'Attendre', {}, 90))
  const fail = vi.fn()
  const track = activitySender(send, fail)
  await track('navigation')
  vi.advanceTimersByTime(89_999)
  await track('navigation')
  expect(send).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(1)
  await track('navigation')
  expect(send).toHaveBeenCalledTimes(2)
  expect(fail).not.toHaveBeenCalled()
})

it('ignores passive and synthetic interactions and preserves unchanged profile identity', async () => {
  const { result } = await mount()
  const original = result.current.user
  request.mockResolvedValueOnce(Response.json(profile))
  const link = document.createElement('a')
  link.href = '/fleet'
  link.onclick = event => event.preventDefault()
  document.body.append(link)
  link.click()
  link.remove()
  document.dispatchEvent(new Event('mousemove'))
  document.dispatchEvent(new Event('scroll'))
  expect(request).toHaveBeenCalledTimes(1)
  await act(async () => { window.dispatchEvent(new Event('focus')) })
  expect(result.current.user).toBe(original)
  expect(request.mock.calls.map(([url]) => url)).toEqual(['/api/v1/me/', '/api/v1/me/'])
})

it('does not poll in a hidden tab and checks on return without renewing', async () => {
  const { result } = await mount()
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  request.mockResolvedValueOnce(denied('session_inactive'))
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  expect(request).toHaveBeenCalledTimes(1)
  visibility.mockReturnValue('visible')
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  expect(request.mock.calls[1][0]).toBe('/api/v1/me/')
  expect(result.current).toMatchObject({ status: 'anonymous', error: { code: 'session_inactive' } })
})

it('detects absolute expiration via the periodic read and cleans up the interval', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  request.mockResolvedValueOnce(Response.json(profile))
  const { result } = renderHook(useAuth, { wrapper: AuthProvider })
  await act(async () => { await vi.advanceTimersByTimeAsync(0) })
  expect(result.current.status).toBe('authenticated')
  request.mockResolvedValueOnce(denied('session_expired'))
  await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
  expect(result.current).toMatchObject({ status: 'anonymous', error: { code: 'session_expired' } })
  await act(async () => { await vi.advanceTimersByTimeAsync(60_000) })
  expect(request).toHaveBeenCalledTimes(2)
})

it('coalesces concurrent rejections and preserves the initial replacement reason', async () => {
  const { result } = await mount()
  request.mockResolvedValueOnce(denied('session_replaced')).mockResolvedValueOnce(denied('session_replaced'))
    .mockResolvedValueOnce(denied('authentication_required'))
  await act(async () => {
    await Promise.allSettled([apiRequest('operations/'), apiRequest('containers/')])
  })
  expect(request).toHaveBeenCalledTimes(4)
  expect(result.current).toMatchObject({ status: 'anonymous', error: { code: 'session_replaced' } })
})

it.each(['csrf_failed', 'permission_denied'])('does not logout for %s', async code => {
  const { result } = await mount()
  request.mockResolvedValueOnce(denied(code))
  await expect(apiRequest('operations/')).rejects.toMatchObject({ code })
  expect(request).toHaveBeenCalledTimes(2)
  expect(result.current.status).toBe('authenticated')
})

it('uses storage change signals only to re-read Django and clears the profile on remote logout', async () => {
  vi.stubGlobal('BroadcastChannel', undefined)
  const { result } = await mount()
  function signal(newValue: string) {
    window.dispatchEvent(new StorageEvent('storage', { key: 'htri.auth.change', newValue }))
  }
  signal('unknown')
  expect(request).toHaveBeenCalledTimes(1)
  request.mockResolvedValueOnce(Response.json({ ...profile, id: 2, roles: ['dispatcher'] }))
  await act(async () => { signal('login') })
  expect(result.current.user?.id).toBe(2)
  request.mockResolvedValueOnce(denied('authentication_required'))
  await act(async () => { signal('logout') })
  expect(result.current).toMatchObject({ status: 'anonymous', user: null, signedOut: true, error: null })
  expect(request.mock.calls.every(([path]) => path === '/api/v1/me/')).toBe(true)
})

it('never queues a logout when a different tab owns the transition lock', async () => {
  vi.stubGlobal('navigator', {
    locks: { request: (_: string, options: { ifAvailable: boolean }, run: (lock: null) => unknown) => {
      expect(options.ifAvailable).toBe(true)
      return run(null)
    } },
  })
  const write = vi.fn()
  await expect(changeSession(write)).rejects.toMatchObject({ code: 'session_busy' })
  expect(write).not.toHaveBeenCalled()
})

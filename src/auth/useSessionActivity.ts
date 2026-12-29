import { useEffect } from 'react'
import { ApiError } from '../api/errors'
import { recordActivity } from './auth.api'
import type { CurrentUser } from './auth.types'

function interaction(event: Event) {
  const target = event.target
  if (!event.isTrusted || !(target instanceof Element)) return
  if (event.type === 'click') {
    const link = target.closest('a[href]')
    if (!(link instanceof HTMLAnchorElement) || link.origin !== location.origin ||
        link.pathname === location.pathname || link.pathname === '/login') return
    return 'navigation'
  }
  if (target.matches('textarea, select, input:not([type=password]), [contenteditable=true]')) return 'edit'
}

// Leading edge only: no delayed POST after a user stops working or leaves a tab.
export function activitySender(send: () => Promise<void>, failed: (error: unknown) => void) {
  let nextAllowed = 0
  let nextEdit = 0
  let sending = false
  return async (kind: 'edit' | 'navigation') => {
    const now = Date.now()
    if (sending || now < nextAllowed || (kind === 'edit' && now < nextEdit)) return
    nextAllowed = now + 5_000
    nextEdit = now + 60_000
    sending = true
    try {
      await send()
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        nextAllowed = Date.now() + (error.retryAfter ?? 60) * 1000
      } else {
        failed(error)
      }
    } finally {
      sending = false
    }
  }
}

export function useSessionActivity(user: CurrentUser | null, verify: () => void) {
  useEffect(() => {
    if (!user) return
    const controller = new AbortController()
    const { signal } = controller
    const send = activitySender(() => recordActivity(signal), error => {
      if (signal.aborted) return
      if (error instanceof ApiError && error.requiresLogin) return // handled by the API client
      verify()
    })
    function track(event: Event) {
      if (document.visibilityState !== 'visible') return
      const kind = interaction(event)
      if (kind) void send(kind)
    }
    document.addEventListener('click', track, { capture: true, signal })
    document.addEventListener('input', track, { signal })
    return () => controller.abort()
  }, [user, verify])
}

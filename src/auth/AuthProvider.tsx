import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ApiError } from '../api/errors.ts'
import { onSessionRejection } from '../api/client.ts'
import { changeSession, listenToTabs, notifyTabs } from './sessionTabs'
import { useSessionActivity } from './useSessionActivity'
import { getCurrentUser, signIn, signOut } from './auth.api.ts'
import type { AuthContextValue, Credentials, Session } from './auth.types.ts'
import { AuthContext } from './useAuth.ts'

type Action =
  | { kind: 'refresh'; source?: 'check' | 'login' | 'logout' | 'invalid'; rejection?: ApiError }
  | { kind: 'logout' }
  | { kind: 'login'; credentials: Credentials }
const anonymous: Session = { status: 'anonymous', user: null }
const unavailable: Session = { status: 'unavailable', user: null }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ status: 'checking', user: null })
  const [pending, setPending] = useState<AuthContextValue['pending']>('refresh')
  const [error, setError] = useState<ApiError | null>(null)
  const active = useRef<{ controller: AbortController; writing: boolean } | null>(null)

  const run = useCallback(async (action: Action, initial = false): Promise<boolean> => {
    // A newer operation can replace a read. Never race two session cookie writes.
    if (active.current?.writing) return false
    const source = action.kind === 'refresh' ? action.source : undefined
    const checking = source === 'check'
    if (checking && active.current) return false
    active.current?.controller.abort()
    const request = { controller: new AbortController(), writing: action.kind !== 'refresh' }
    active.current = request
    const { signal } = request.controller
    if (source && !checking) setSession({ status: 'checking', user: null })
    if (!initial && !checking) {
      setPending(action.kind)
      setError(null)
    }

    try {
      if (action.kind === 'logout') {
        await changeSession(() => signOut(signal))
        signal.throwIfAborted()
        setSession({ status: 'anonymous', user: null, signedOut: true })
        notifyTabs('logout')
        return true
      }

      if (action.kind === 'login') {
        await changeSession(() => signIn(action.credentials, signal))
        signal.throwIfAborted()
        notifyTabs('login')
        request.writing = false
        // The session changed. Never show the previous account during profile loading.
        setSession({ status: 'checking', user: null })
      }

      const user = await getCurrentUser(signal)
      signal.throwIfAborted()
      setSession(previous => {
        // Preserve mounted modules and their fetched data on unchanged periodic reads.
        const old = previous.user
        if (checking && old && old.id === user.id && old.username === user.username &&
            old.full_name === user.full_name && old.is_superuser === user.is_superuser &&
            old.roles.join() === user.roles.join()) return previous
        return { status: 'authenticated', user }
      })
      return true
    } catch (cause) {
      if (signal.aborted) return false
      const failure = cause instanceof ApiError
        ? cause
        : new ApiError(0, 'unexpected_error', 'Impossible de vérifier la session.')
      if (failure.requiresLogin) {
        setSession(source === 'logout' ? { status: 'anonymous', user: null, signedOut: true } : anonymous)
        const reason = action.kind === 'refresh' && action.rejection ? action.rejection : failure
        if (source === 'logout' || (reason.code === 'authentication_required' && !source)) {
          setError(null)
        } else {
          setError(reason)
        }
        if (checking) notifyTabs('invalid')
      } else {
        setError(failure)
        // A rejected write keeps the previous session. A lost response leaves it unknown.
        if (request.writing && failure.status >= 400 && failure.status < 500) {
          setSession(previous => previous.status === 'checking' ? unavailable : previous)
        } else {
          setSession(unavailable)
        }
      }
      return false
    } finally {
      if (active.current === request) {
        active.current = null
        setPending(null)
      }
    }
  }, [])

  const refresh = useCallback(() => run({ kind: 'refresh' }), [run])
  const login = useCallback((credentials: Credentials) => run({ kind: 'login', credentials }), [run])
  const logout = useCallback(() => run({ kind: 'logout' }), [run])

  const verify = useCallback(() => {
    void run({ kind: 'refresh', source: 'check' })
  }, [run])

  useSessionActivity(pending === 'login' || pending === 'logout' ? null : session.user, verify)

  useEffect(() => listenToTabs(source => {
    void run({ kind: 'refresh', source })
  }), [run])

  useEffect(() => {
    if (!session.user) return
    const unsubscribe = onSessionRejection(rejection => {
      void run({ kind: 'refresh', source: 'check', rejection })
    })
    function checkVisible() {
      if (document.visibilityState === 'visible') verify()
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) void run({ kind: 'refresh', source: 'invalid' })
    }
    const timer = window.setInterval(checkVisible, 60_000)
    document.addEventListener('visibilitychange', checkVisible)
    window.addEventListener('focus', checkVisible)
    window.addEventListener('pageshow', restore)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', checkVisible)
      window.removeEventListener('focus', checkVisible)
      window.removeEventListener('pageshow', restore)
      unsubscribe()
    }
  }, [session.user, verify, run])

  useEffect(() => {
    // StrictMode may immediately dispose the first mount before a read is needed.
    let disposed = false
    queueMicrotask(() => {
      if (!disposed && !active.current) void run({ kind: 'refresh' }, true)
    })
    return () => {
      disposed = true
      active.current?.controller.abort()
      active.current = null
    }
  }, [run])

  return (
    <AuthContext.Provider value={{ ...session, pending, error, refresh, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

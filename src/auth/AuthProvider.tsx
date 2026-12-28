import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ApiError } from '../api/errors.ts'
import { getCurrentUser, signIn, signOut } from './auth.api.ts'
import type { AuthContextValue, Credentials, Session } from './auth.types.ts'
import { AuthContext } from './useAuth.ts'

type Action = { kind: 'refresh' | 'logout' } | { kind: 'login'; credentials: Credentials }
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
    active.current?.controller.abort()
    const request = { controller: new AbortController(), writing: action.kind !== 'refresh' }
    active.current = request
    const { signal } = request.controller
    if (!initial) {
      setPending(action.kind)
      setError(null)
    }

    try {
      if (action.kind === 'logout') {
        await signOut(signal)
        signal.throwIfAborted()
        setSession({ status: 'anonymous', user: null, signedOut: true })
        return true
      }

      if (action.kind === 'login') {
        await signIn(action.credentials, signal)
        signal.throwIfAborted()
        request.writing = false
        // The session changed. Never show the previous account during profile loading.
        setSession({ status: 'checking', user: null })
      }

      const user = await getCurrentUser(signal)
      signal.throwIfAborted()
      setSession({ status: 'authenticated', user })
      return true
    } catch (cause) {
      if (signal.aborted) return false
      const failure = cause instanceof ApiError
        ? cause
        : new ApiError(0, 'unexpected_error', 'Impossible de vérifier la session.')
      if (failure.requiresLogin) {
        setSession(anonymous)
        if (failure.code !== 'authentication_required') setError(failure)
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

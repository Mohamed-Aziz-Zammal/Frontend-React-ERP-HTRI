import { Navigate, Outlet, useLocation } from 'react-router'
import { hasWorkspace } from './permissions'
import { useAuth } from './useAuth'

export function ProtectedRoute() {
  const auth = useAuth()
  const { pathname, search, hash } = useLocation()
  if (auth.status === 'anonymous') {
    // Explicit logout must not carry the previous account's destination into a new session.
    const state = auth.signedOut ? null : { from: { pathname, search, hash } }
    return <Navigate to="/login" replace state={state} />
  }
  if (auth.status !== 'authenticated') return null
  const noAccessPage = pathname.toLowerCase().replace(/\/+$/, '') === '/no-access'
  if (!hasWorkspace(auth.user)) {
    return noAccessPage ? <Outlet /> : <Navigate to="/no-access" replace />
  }
  return noAccessPage ? <Navigate to="/dashboard" replace /> : <Outlet />
}

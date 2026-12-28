import { LogOut } from 'lucide-react'
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { ProtectedRoute } from '../auth/ProtectedRoute'
import { canAccess, hasWorkspace, moduleRoutes, type ModuleRoute } from '../auth/permissions'
import { useAuth } from '../auth/useAuth'
import { LoginPage } from '../pages/LoginPage'

function LoginRoute() {
  const { state } = useLocation()
  const auth = useAuth()
  if (auth.status !== 'authenticated') return <LoginPage />
  if (!hasWorkspace(auth.user)) return <Navigate to="/no-access" replace />

  // Rebuild destinations from known routes, never from an arbitrary redirect URL.
  const from = state?.from
  const path = typeof from?.pathname === 'string' ? from.pathname.toLowerCase().replace(/\/+$/, '') : ''
  const route = moduleRoutes.find(item => item.path === path)
  const pathname = route?.path ?? '/dashboard'
  const restore = !!route || path === '/dashboard'
  const search = restore && typeof from.search === 'string' && from.search.startsWith('?') &&
    !from.search.includes('#') ? from.search : ''
  const hash = restore && typeof from.hash === 'string' && from.hash.startsWith('#') ? from.hash : ''
  return <Navigate replace to={{ pathname, search, hash }} />
}

function Workspace() {
  const auth = useAuth()

  return (
    <div>
      <Outlet />
      {auth.error && <p role="alert" className="error">{auth.error.message}</p>}
      <button className="primary mt-8" disabled={!!auth.pending} onClick={auth.logout}>
        <LogOut aria-hidden /> {auth.pending === 'logout' ? 'Déconnexion…' : 'Se déconnecter'}
      </button>
    </div>
  )
}

function Dashboard() {
  const { user } = useAuth()
  return (
    <>
      <h1>Bienvenue</h1>
      <p className="mt-3 wrap-anywhere">{user?.full_name.trim() || user?.username}</p>
    </>
  )
}

function ReturnLink() {
  return <Link className="mt-5 inline-block text-action underline" to="/">Retour à l’accueil</Link>
}

function ModulePage({ route }: { route: ModuleRoute }) {
  const { user } = useAuth()
  if (!user || !canAccess(user, route)) {
    return (
      <>
        <h1>Accès refusé</h1>
        <p className="mt-4">Votre compte ne dispose pas des droits nécessaires pour cette page.</p>
        <ReturnLink />
      </>
    )
  }
  return (
    <>
      <h1>{route.title}</h1>
      <p className="mt-4">Ce module est en cours de préparation.</p>
      <ReturnLink />
    </>
  )
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<LoginRoute />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Workspace />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/no-access" element={
            <>
              <h1>Aucun rôle attribué</h1>
              <p className="mt-4">Contactez votre administrateur pour accéder aux modules.</p>
            </>
          } />
          {moduleRoutes.map(route => (
            <Route key={route.path} path={route.path} element={<ModulePage route={route} />} />
          ))}
        </Route>
      </Route>
      <Route path="*" element={
        <>
          <h1>Page introuvable</h1>
          <p className="mt-4">Cette page n’existe pas.</p>
          <ReturnLink />
        </>
      } />
    </Routes>
  )
}

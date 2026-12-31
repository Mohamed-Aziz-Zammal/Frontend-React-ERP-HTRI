import { Link, Navigate, Route, Routes, useLocation } from 'react-router'
import { LogisticsPage } from '../modules/logistics/LogisticsPage'
import { CoordinationPage } from '../modules/coordination/CoordinationPage'
import { PlanningPage } from '../modules/planning/PlanningPage'
import { DispatchPage } from '../modules/dispatch/DispatchPage'
import { MonitoringPage } from '../modules/monitoring/MonitoringPage'
import { FleetPage } from '../modules/fleet/FleetPage'
import { AccountsPage } from '../modules/accounts/AccountsPage'
import { CustomersPage } from '../modules/customers/CustomersPage'
import { AppLayout } from '../layouts/AppLayout'
import { Dashboard } from '../features/dashboard/Dashboard'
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
  if ((user.is_superuser || user.roles.includes('fleet_manager')) &&
    (route.path === '/fleet' || route.path === '/fleet/monitoring' || route.path === '/inventory' || route.path === '/maintenance')) {
    return <FleetPage key={user.id + route.path} section={route.path} title={route.title} />
  }
  if (route.path === '/accounts') return <AccountsPage key={user.id} />
  if (route.path === '/fleet' && user.roles.includes('dispatcher')) {
    return <DispatchPage key={'fleet-' + user.id} fleetOnly />
  }
  if (route.path === '/monitoring') {
    return <MonitoringPage key={[user.id, user.is_superuser, ...user.roles].join(':')}
      commercial={user.is_superuser || user.roles.includes('director')} />
  }
  if (route.path === '/coordination') return <CoordinationPage key={user.id} />
  if (route.path === '/export-planning') return <PlanningPage key={user.id} />
  if (route.path === '/dispatch') return <DispatchPage key={user.id} />
  if (route.path === '/park') return <DispatchPage key={'park-' + user.id} parkOnly
    plannerPark={!user.is_superuser && !user.roles.includes('dispatcher')} />
  if (route.path === '/dispatch-inbox') return <PlanningPage key={'inbox-' + user.id} inbox />
  if (route.path === '/logistics') {
    return <LogisticsPage key={[user.id, user.is_superuser, ...user.roles].join(':')}
      admin={user.is_superuser} editor={user.is_superuser || user.roles.includes('data_entry')} />
  }
  if (route.path === '/customers') {
    return <CustomersPage key={[user.id, user.is_superuser, ...user.roles].join(':')} admin={user.is_superuser} />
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
        <Route element={<AppLayout />}>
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

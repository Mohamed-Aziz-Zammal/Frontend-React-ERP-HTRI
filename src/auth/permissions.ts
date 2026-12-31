import type { BusinessRole, CurrentUser } from './auth.types'

export interface ModuleRoute {
  path: string
  title: string
  roles: readonly BusinessRole[]
}

// Keep navigation and route checks aligned with the corresponding DRF permissions.
export const moduleRoutes: readonly ModuleRoute[] = [
  { path: '/customers', title: 'Clients', roles: ['data_entry'] },
  { path: '/logistics', title: 'Logistique', roles: ['data_entry', 'planner', 'dispatcher'] },
  { path: '/coordination', title: 'Coordination export', roles: ['coordinator'] },
  { path: '/export-planning', title: 'Programme des voyages', roles: ['planner'] },
  { path: '/dispatch-inbox', title: 'Voyages à affecter', roles: ['dispatcher'] },
  { path: '/dispatch', title: 'Exécution des voyages', roles: ['dispatcher'] },
  { path: '/park', title: 'Parc HTRI', roles: ['planner', 'dispatcher'] },
  { path: '/operations', title: 'Opérations', roles: ['planner', 'dispatcher'] },
  { path: '/operations/new', title: 'Nouvelle opération', roles: ['planner'] },
  { path: '/fleet', title: 'Parc automobile', roles: ['dispatcher', 'fleet_manager'] },
  { path: '/fleet/monitoring', title: 'Suivi du parc', roles: ['fleet_manager'] },
  { path: '/maintenance', title: 'Maintenance', roles: ['fleet_manager'] },
  { path: '/inventory', title: 'Stock et achats', roles: ['fleet_manager'] },
  { path: '/monitoring', title: 'Suivi des dossiers', roles: ['director', 'planner'] },
  { path: '/accounts', title: 'Comptes', roles: [] },
]

export function canAccess(user: CurrentUser, route: ModuleRoute) {
  return user.is_superuser || route.roles.some(role => user.roles.includes(role))
}

export function hasWorkspace(user: CurrentUser) {
  return moduleRoutes.some(route => canAccess(user, route))
}

export function isDataEntryOnly(user: CurrentUser) {
  return !user.is_superuser && user.roles.length === 1 && user.roles[0] === 'data_entry'
}

import { Boxes, ChartNoAxesCombined, ClipboardList, Container, Plus, Truck, Users, Wrench } from 'lucide-react'
import { canAccess, moduleRoutes } from '../auth/permissions'
import type { CurrentUser, BusinessRole } from '../auth/auth.types'

const sections = [
  { title: 'Administration', paths: ['/accounts'] },
  { title: 'Suivi', paths: ['/monitoring'] },
  { title: 'Gestion flotte', paths: ['/fleet', '/fleet/monitoring', '/maintenance'] },
  { title: 'Transport', paths: ['/coordination', '/export-planning', '/dispatch-inbox', '/dispatch', '/park', '/operations', '/operations/new'] },
  { title: 'Clients & logistique', paths: ['/customers', '/logistics', '/inventory'] },
]

const items = {
  '/accounts': [Users, 'Comptes, accès et temps de connexion'],
  '/monitoring': [ChartNoAxesCombined, 'Avancement des dossiers import et export'],
  '/dispatch': [Truck, 'Ressources, suivi et primes'],
  '/park': [Container, 'Conteneurs au parc et sorties'],
  '/coordination': [Container, 'Conteneurs et rendez-vous clients'],
  '/export-planning': [ClipboardList, 'Priorités, trajets et validations'],
  '/dispatch-inbox': [Truck, 'Voyages validés par la planification'],
  '/customers': [Users, 'Consulter les fiches clients'],
  '/logistics': [Container, 'Dossiers, réservations et conteneurs'],
  '/operations': [ClipboardList, 'Consulter les bons de transport'],
  '/operations/new': [Plus, 'Planifier un transport'],
  '/fleet': [Truck, 'Véhicules, remorques et chauffeurs'],
  '/fleet/monitoring': [ChartNoAxesCombined, 'Kilométrage, gasoil et péages'],
  '/maintenance': [Wrench, 'Interventions, pneus et vidanges'],
  '/inventory': [Boxes, 'Articles, fournisseurs et réceptions'],
} as const

export function navigation(user: CurrentUser) {
  const transportOnly = !user.is_superuser && user.roles.length === 1 && ['planner', 'dispatcher'].includes(user.roles[0])
  const hidden = transportOnly ? ['/operations', '/operations/new', '/logistics'] : []
  const links = moduleRoutes.filter(route => canAccess(user, route) && !hidden.includes(route.path)).map(route => {
    const [icon, description] = items[route.path as keyof typeof items]
    return { ...route, icon, description }
  })
  const groups = sections.map(section => ({
    title: section.title,
    links: section.paths.flatMap(path => links.filter(link => link.path === path)),
  })).filter(group => group.links.length > 0)
  return { links, groups }
}

const roles: Record<BusinessRole, string> = {
  director: 'Direction',
  coordinator: 'Coordination export',
  data_entry: 'Agent de saisie', planner: 'Planificateur', dispatcher: 'Répartiteur', fleet_manager: 'Gestionnaire de parc',
}

export function profile(user: CurrentUser) {
  const name = user.full_name.trim() || user.username
  const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  const role = user.is_superuser ? 'Superutilisateur' : user.roles.map(key => roles[key]).join(' · ') || 'Aucun rôle'
  return { name, initials, role }
}

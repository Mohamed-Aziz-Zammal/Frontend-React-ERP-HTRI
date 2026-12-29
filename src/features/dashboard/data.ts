import { Boxes, ClipboardList, Container, FolderOpen, Ship, Truck, Users, Contact, Wrench } from 'lucide-react'
import { apiRequest } from '../../api/client'
import type { CurrentUser } from '../../auth/auth.types'
import { navigation } from '../../layouts/navigation'

const metrics = [
  { endpoint: 'operations', label: 'Opérations', path: '/operations', icon: ClipboardList },
  { endpoint: 'customers', label: 'Clients', path: '/customers', icon: Users },
  { endpoint: 'vehicles', label: 'Véhicules enregistrés', path: '/fleet', icon: Truck },
  { endpoint: 'drivers', label: 'Chauffeurs', path: '/fleet', icon: Contact },
  { endpoint: 'containers', label: 'Conteneurs', path: '/logistics', icon: Container },
  { endpoint: 'dossiers', label: 'Dossiers', path: '/logistics', icon: FolderOpen },
  { endpoint: 'bookings', label: 'Réservations', path: '/logistics', icon: Ship },
  { endpoint: 'maintenance-interventions', label: 'Interventions', path: '/maintenance', icon: Wrench },
  { endpoint: 'articles', label: 'Articles', path: '/inventory', icon: Boxes },
] as const

export function dashboardMetrics(user: CurrentUser) {
  const { links } = navigation(user)
  return metrics.filter(metric => links.some(link => link.path === metric.path)).slice(0, 4)
}

export interface Page {
  count: number
  results: Record<string, unknown>[]
}

export async function loadPage(endpoint: string, signal: AbortSignal): Promise<Page> {
  const data = await apiRequest<Page>(endpoint + '/', { signal })
  if (!Number.isSafeInteger(data?.count) || data.count < 0 || !Array.isArray(data.results) ||
      !data.results.every(row => row && typeof row === 'object')) {
    throw new Error('Réponse inattendue.')
  }
  return data
}

export function previewKind(user: CurrentUser) {
  const available = dashboardMetrics(user)
  if (available.some(metric => metric.endpoint === 'operations')) return 'operations'
  if (available.some(metric => metric.endpoint === 'containers')) return 'containers'
  return 'vehicles'
}

const tunis = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Tunis',
})

export function format(value: unknown, date = false) {
  if (typeof value === 'number') return String(value)
  if (typeof value !== 'string' || !value.trim()) return '—'
  if (!date) return value
  return Number.isNaN(Date.parse(value)) ? '—' : tunis.format(new Date(value))
}

export const previews = {
  operations: {
    title: 'Opérations de transport', group: 'Statut des opérations',
    columns: ['N° BT', 'Départ', 'Destination', 'Début prévu', 'Chauffeur', 'Statut'],
    fields: ['bt_number', 'departure', 'destination', 'planned_start_at', 'driver_name', 'status_label'],
    note: 'Par date de début prévue décroissante',
  },
  vehicles: {
    title: 'Parc automobile', group: 'Répartition par type',
    columns: ['Immatriculation', 'Nombre d’essieux', 'Type de véhicule'],
    fields: ['registration_number', 'axle_count', 'vehicle_type'],
    note: 'Aperçu des véhicules enregistrés',
  },
  containers: {
    title: 'Conteneurs', group: 'Statut des conteneurs',
    columns: ['N° conteneur', 'Type', 'Dernier changement', 'Statut'],
    fields: ['container_number', 'container_type', 'status_updated_at', 'status_label'],
    note: 'Aperçu des conteneurs enregistrés',
  },
}

export function previewRows(kind: keyof typeof previews, page: Page) {
  return page.results.map(row => previews[kind].fields.map(field => format(row[field], field.endsWith('_at'))))
}

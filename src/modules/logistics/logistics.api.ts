import { useEffect, useState } from 'react'
import { apiRequest } from '../../api/client'
import { ApiError } from '../../api/errors'

export type Tab = 'dossiers' | 'bookings'
interface Reference {
  id: number
  customer: number
  customer_name: string
  dossier_reference: string
  created_at: string
  is_locked: boolean
}
export interface Dossier extends Reference {
  booking: number | null
  booking_reference: string | null
  booking_created_at: string | null
}
export interface Booking extends Reference {
  dossier: number
  booking_reference: string
  dossier_created_at: string
}
export interface LinkRow {
  id: number
  booking: number
  container_number: string
  container_type: string
  seal_number: string
}
export interface Page<T> { count: number; results: T[] }
export const pageSize = 25
const formatter = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Tunis' })
export function date(value: string) {
  return Number.isNaN(Date.parse(value)) ? '—' : formatter.format(new Date(value))
}

export function explain(error: unknown, writing = false) {
  if (error instanceof ApiError) {
    if (error.requiresLogin) return 'Session expirée. Veuillez vous reconnecter.'
    if (error.status === 403) return 'Accès refusé. Vérifiez votre session.'
    if (error.status === 404) return 'Fiche ou page introuvable. Actualisez la liste.'
    if (error.status === 400) {
      const messages = Object.values(error.fields).flat().filter(item => typeof item === 'string')
      return messages.join(' ') || 'Vérifiez les références et les scellés.'
    }
  }
  return writing ? 'Opération non confirmée. Actualisez la fiche avant de réessayer.' :
    'Impossible de charger les données.'
}

function validPage(data: unknown) {
  if (!data || typeof data !== 'object' || !('count' in data) || !('results' in data)) return false
  return Number.isSafeInteger(data.count) && Array.isArray(data.results) &&
    data.results.every(item => Number.isSafeInteger(item?.id))
}

export function useResource<T>(path: string, version = 0): { data?: T; error?: string } {
  const [result, setResult] = useState<{ path: string; version: number; data?: T; error?: string }>()
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const { signal } = controller
    queueMicrotask(async () => {
      if (signal.aborted) return
      try {
        const data = await apiRequest<T>(path, { signal })
        if (!data || (path.includes('?') && !validPage(data))) {
          throw new Error('Réponse incomplète.')
        }
        if (!signal.aborted) setResult({ path, version, data })
      } catch (error) {
        if (!signal.aborted) setResult({ path, version, error: explain(error) })
      }
    })
    return () => controller.abort()
  }, [path, version])
  return result?.path === path && result.version === version ? result : {}
}

import { apiRequest } from '../../../api/client'
import type { Choice, Receipt, Submission } from './dossierEntry.types'

export type Resource = 'customers' | 'containers'

export async function listContainers(page: number, signal: AbortSignal) {
  const data = await apiRequest<{ count: number; results: Record<string, unknown>[] }>(
    'containers/?page=' + page, { signal },
  )
  if (!Number.isSafeInteger(data?.count) || data.count < 0 || !Array.isArray(data.results)) {
    throw new Error('Réponse inattendue.')
  }
  const choices = data.results.map((row): Choice => {
    const name = row.container_number
    if (typeof row.id !== 'number' || !Number.isSafeInteger(row.id) || typeof name !== 'string') {
      throw new Error('Fiche invalide.')
    }
    const details = [row.container_type]
    return { id: row.id, name, details: details.filter(Boolean).join(' · ') }
  })
  return { choices, pages: Math.max(1, Math.ceil(data.count / 25)) }
}

export async function saveDossier(body: Submission, signal: AbortSignal) {
  const result = await apiRequest<Receipt>('dossiers/complete/', { method: 'POST', body, signal })
  if (!Number.isSafeInteger(result?.dossier?.id) || typeof result.dossier.dossier_reference !== 'string' ||
      typeof result.booking?.booking_reference !== 'string' || typeof result.customer?.name !== 'string' ||
      !Array.isArray(result.booking_containers) || result.booking_containers.length !== body.containers.length ||
      !result.booking_containers.every(row => typeof row?.container_number === 'string')) {
    throw new Error('Confirmation indisponible.')
  }
  return result
}

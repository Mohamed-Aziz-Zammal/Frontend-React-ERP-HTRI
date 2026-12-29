import { apiRequest } from '../../../api/client'
import type { Receipt, Submission } from './dossierEntry.types'

export type Resource = 'customers' | 'containers'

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

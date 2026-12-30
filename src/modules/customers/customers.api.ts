import { apiRequest } from '../../api/client'
import { ApiError } from '../../api/errors'
import type { Customer, CustomerInput, CustomerPage } from './customers.types'

export const pageSize = 25

export async function listCustomers(page: number, search: string, signal: AbortSignal) {
  const params = new URLSearchParams({ page: String(page) })
  if (search.trim()) params.set('search', search.trim())
  const data = await apiRequest<CustomerPage>('customers/?' + params, { signal })
  if (!Number.isSafeInteger(data?.count) || data.count < 0 || !Array.isArray(data.results) ||
    !data.results.every(row => Number.isSafeInteger(row?.id) && typeof row.name === 'string')) {
    throw new Error('Liste de clients invalide.')
  }
  return data
}

// PUT replaces every editable field. Never initialise it from an incomplete response.
function checkedCustomer(row: Customer, id: number) {
  if (row?.id !== id || (row.code !== null && typeof row.code !== 'string') ||
    ![row.name, row.email, row.phone, row.address, row.created_at].every(value => typeof value === 'string')) {
    throw new Error('Fiche client incomplète.')
  }
  return row
}

export async function getCustomer(id: number, signal: AbortSignal) {
  return checkedCustomer(await apiRequest<Customer>('customers/' + id + '/', { signal }), id)
}

export async function updateCustomer(customer: Customer, values: CustomerInput, signal: AbortSignal) {
  const { id, name, code, phone, email, address } = customer
  const body = { ...values, original: { name, code, phone, email, address } }
  return checkedCustomer(await apiRequest<Customer>('customers/' + id + '/', { method: 'PUT', body, signal }), id)
}

export function deleteCustomer(id: number, signal: AbortSignal) {
  return apiRequest<void>('customers/' + id + '/', { method: 'DELETE', signal })
}

export function messageFor(error: unknown, action: 'read' | 'write' = 'read') {
  if (error instanceof ApiError) {
    if (error.requiresLogin) return 'Session expirée. Veuillez vous reconnecter.'
    if (error.code === 'csrf_failed' || error.code === 'csrf_missing') return 'Vérifiez votre session avant de réessayer.'
    if (error.status === 403) return 'Accès refusé.'
    if (error.status === 404) return 'Client ou page introuvable.'
    if (error.status === 400) {
      const messages = error.fields.non_field_errors ?? error.fields.search
      return Array.isArray(messages) ? messages.join(' ') : 'Vérifiez les informations saisies.'
    }
  }
  return action === 'read' ? 'Impossible de charger les données.' :
    'Opération non confirmée. Vérifiez la fiche avant de réessayer.'
}


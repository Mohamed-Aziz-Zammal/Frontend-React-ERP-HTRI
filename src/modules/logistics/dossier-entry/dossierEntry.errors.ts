import { ApiError } from '../../../api/errors'

export type Errors = Record<string, string>

// DRF returns nested serializer errors, model fields and dotted line errors.
export function fieldErrors(fields: Record<string, unknown>) {
  const errors: Errors = {}
  function visit(value: unknown, path: string) {
    if (typeof value === 'string') {
      const key = path.replace(/(^|\.)non_field_errors$/, '') || 'form'
      errors[key] = [errors[key], value].filter(Boolean).join(' ')
    } else if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, typeof item === 'string' ? path : path + '.' + index))
    } else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) {
        const prefix = !path && ['name', 'code', 'email', 'phone', 'address'].includes(key) ? 'customer' : path
        visit(item, prefix ? prefix + '.' + key : key)
      }
    }
  }
  visit(fields, '')
  return errors
}

export function failureMessage(error: unknown, writing = false) {
  if (error instanceof ApiError) {
    if (error.requiresLogin) return 'Session expirée. Veuillez vous reconnecter.'
    if (error.code === 'csrf_missing' || error.code === 'csrf_failed') return 'Vérification de sécurité impossible. Vérifiez votre session.'
    if (error.status === 403) return 'Accès refusé.'
    if (error.status === 404) return 'Ressource introuvable.'
    if (error.status === 400) return 'Vérifiez les informations saisies.'
    if (error.status === 429) return 'Trop de demandes. Veuillez patienter.'
  }
  return writing ? 'Enregistrement non confirmé. Vérifiez si le dossier existe avant de renvoyer la fiche.'
    : 'Impossible de charger la liste.'
}


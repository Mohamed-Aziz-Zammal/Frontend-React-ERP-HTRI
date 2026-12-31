import { ApiError } from '../../api/errors'

export type Account = {
  id: number; username: string; full_name: string; email: string
  active: boolean; editable: boolean; online: boolean; roles: string[]
  last_login: string | null; seconds: { today: number; month: number; total: number }
}
export type Edit = { kind: 'new' } | { kind: 'status' | 'roles' | 'password'; account: Account }

export const fields = [
  ['username', 'Identifiant', 'text'], ['email', 'Adresse électronique', 'email'],
  ['first_name', 'Prénom', 'text'], ['last_name', 'Nom', 'text'],
  ['password1', 'Mot de passe', 'password'], ['password2', 'Confirmer le mot de passe', 'password'],
] as const

export function explain(error: unknown) {
  if (!(error instanceof ApiError)) return 'Erreur inattendue. Réessayez.'
  if (error.status === 403) return 'Accès refusé. Vérifiez vos droits et votre session.'
  if (error.status === 404) return 'Compte introuvable. Actualisez la liste.'
  return Object.entries(error.fields).map(([key, messages]) => {
    const label = fields.find(([name]) => name === key)?.[1]
    return (label ? label + ' · ' : '') + String(messages)
  }).join(' · ') || error.message
}

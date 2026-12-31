import type { ApiError } from '../api/errors.ts'

export const businessRoles = ['data_entry', 'coordinator', 'planner', 'dispatcher', 'fleet_manager', 'director'] as const
export type BusinessRole = typeof businessRoles[number]

export interface CurrentUser {
  id: number
  username: string
  full_name: string
  is_superuser: boolean
  roles: readonly BusinessRole[]
}

export interface Credentials {
  email: string
  password: string
}

export type Session =
  | { status: 'checking' | 'unavailable'; user: null }
  | { status: 'anonymous'; user: null; signedOut?: boolean }
  | { status: 'authenticated'; user: CurrentUser }

export type AuthContextValue = Session & {
  pending: 'login' | 'logout' | 'refresh' | null
  error: ApiError | null
  login: (credentials: Credentials) => Promise<boolean>
  logout: () => Promise<boolean>
  refresh: () => Promise<boolean>
}

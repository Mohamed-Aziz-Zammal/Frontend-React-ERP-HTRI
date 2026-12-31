// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../App'
import { AuthContext } from '../auth/useAuth'
import type { AuthContextValue, BusinessRole, Session } from '../auth/auth.types'
import { canAccess, moduleRoutes } from '../auth/permissions'

afterEach(cleanup)

function account(roles: BusinessRole[], superuser = false) {
  return { id: 1, username: 'DEMO-AZIZ-agent', full_name: '', is_superuser: superuser, roles }
}

function connected(roles: BusinessRole[], superuser = false): Session {
  return { status: 'authenticated', user: account(roles, superuser) }
}

const anonymous: Session = { status: 'anonymous', user: null }

function CurrentPath() {
  const { pathname, search, hash } = useLocation()
  return <output data-testid="path">{pathname + search + hash}</output>
}

function mount(path: string, initial: Session, state?: unknown) {
  function tree(session: Session) {
    const auth: AuthContextValue = {
      ...session, pending: null, error: null, refresh: vi.fn(), logout: vi.fn(), login: vi.fn(),
    }
    return (
      <MemoryRouter initialEntries={[{ pathname: path, state }]}>
        <AuthContext.Provider value={auth}>
          <App />
          <CurrentPath />
        </AuthContext.Provider>
      </MemoryRouter>
    )
  }
  const view = render(tree(initial))
  return (session: Session) => view.rerender(tree(session))
}

const path = () => screen.getByTestId('path').textContent

it('waits for session verification and keeps the original route on network failure', async () => {
  const update = mount('/operations', { status: 'checking', user: null })
  expect(screen.queryByRole('form')).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Opérations' })).toBeNull()
  update({ status: 'unavailable', user: null })
  expect(path()).toBe('/operations')
  expect(screen.getByText('Réessayer')).toBeTruthy()
  update(connected(['planner']))
  expect(await screen.findByRole('heading', { name: 'Opérations' })).toBeTruthy()
})

it('restores a protected destination after login and reapplies its permissions', async () => {
  const update = mount('/operations/new', anonymous)
  await screen.findByText('Connexion')
  expect(path()).toBe('/login')
  update(connected(['dispatcher']))
  await screen.findByRole('heading', { name: 'Accès refusé' })
  expect(path()).toBe('/operations/new')
  expect(screen.queryByRole('heading', { name: 'Nouvelle opération' })).toBeNull()
  update(connected(['dispatcher', 'planner']))
  expect(screen.getByRole('heading', { name: 'Nouvelle opération' })).toBeTruthy()
  update(anonymous)
  await waitFor(() => expect(path()).toBe('/login'))
})

it.each(['https://example.test/', '//example.test/', '/login', '/missing', '/no-access'])(
  'ignores untrusted or looping destinations %s', async pathname => {
    mount('/login', connected(['planner']), { from: { pathname } })
    await screen.findByRole('heading', { name: 'Tableau de bord' })
    expect(path()).toBe('/dashboard')
  },
)

it('sends roleless users to a dedicated page with logout and handles a new role', async () => {
  const update = mount('/fleet', connected([]))
  await screen.findByRole('heading', { name: 'Aucun rôle attribué' })
  expect(path()).toBe('/no-access')
  expect(screen.getByText('Se déconnecter')).toBeTruthy()
  update(connected(['fleet_manager']))
  await waitFor(() => expect(path()).toBe('/dashboard'))
})

it('opens availability instead of a placeholder for the dispatcher fleet route', async () => {
  const pool = { total: 1, available: 1, maintenance: 0, entries: [{ id: 1, label: 'DEMO-AZIZ-C', reason: null }] }
  const request = vi.fn(async () => Response.json({ driver: pool, vehicle: pool, trailer: pool }))
  vi.stubGlobal('fetch', request)
  try {
    mount('/fleet', connected(['dispatcher']))
    await screen.findByLabelText('Filtrer · Camion')
    expect(screen.getByLabelText('Filtrer · Remorque')).toBeTruthy()
    expect(screen.getByLabelText('Filtrer · Chauffeur')).toBeTruthy()
    expect(screen.queryByText(/en cours de préparation/)).toBeNull()
    expect(request).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
  }
})

it('clears the previous destination after explicit logout', async () => {
  const update = mount('/operations', connected(['planner']))
  update({ status: 'anonymous', user: null, signedOut: true })
  await screen.findByText('Connexion')
  update(connected(['planner']))
  await screen.findByRole('heading', { name: 'Tableau de bord' })
  expect(path()).toBe('/dashboard')
})

it('opens the dashboard from root for a superuser without business roles', async () => {
  mount('/', connected([], true))
  await screen.findByRole('heading', { name: 'Tableau de bord' })
  expect(path()).toBe('/dashboard')
})

it('keeps a missing page separate from a permission refusal', () => {
  mount('/missing', connected(['planner']))
  expect(screen.getByText('Page introuvable')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Accès refusé' })).toBeNull()
})

it.each(moduleRoutes)('protects $path against anonymous access and allows superusers', async route => {
  const update = mount(route.path, anonymous)
  await screen.findByText('Connexion')
  update(connected([], true))
  await screen.findByRole('heading', { name: route.title })
  expect(path()).toBe(route.path)
})

const expected: Record<BusinessRole, string[]> = {
  data_entry: ['/customers', '/logistics'],
  coordinator: ['/coordination'],
  planner: ['/logistics', '/export-planning', '/park', '/operations', '/operations/new', '/monitoring'],
  director: ['/monitoring'],
  dispatcher: ['/logistics', '/dispatch-inbox', '/dispatch', '/park', '/operations', '/fleet'],
  fleet_manager: ['/fleet', '/fleet/monitoring', '/maintenance', '/inventory'],
}

it.each(Object.keys(expected) as BusinessRole[])('matches Django permissions for %s', role => {
  const visible = moduleRoutes.filter(route => canAccess(account([role]), route))
  expect(visible.map(route => route.path)).toEqual(expected[role])
})

it('denies the client route to a planner and allows combined data entry roles', async () => {
  const request = vi.fn(async () => Response.json({ count: 0, results: [] }))
  vi.stubGlobal('fetch', request)
  try {
    const update = mount('/customers', connected(['planner']))
    expect(await screen.findByRole('heading', { name: 'Accès refusé' })).toBeTruthy()
    expect(request).not.toHaveBeenCalled()
    update(connected(['planner', 'data_entry']))
    await screen.findByText('Aucun client enregistré.')
    expect(request).toHaveBeenCalledOnce()
  } finally { vi.unstubAllGlobals() }
})

// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '../../App'
import { AuthContext } from '../../auth/useAuth'
import type { BusinessRole } from '../../auth/auth.types'
import { dashboardMetrics, previewRows } from './data'

function user(roles: BusinessRole[], is_superuser = false) {
  return { id: 1, username: 'DEMO-AZIZ-agent', full_name: '', roles, is_superuser }
}

const request = vi.fn<typeof fetch>()
function mount(roles: BusinessRole[]) {
  const refresh = vi.fn()
  vi.stubGlobal('fetch', request)
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AuthContext.Provider value={{ user: user(roles), status: 'authenticated', pending: null,
        login: vi.fn(), logout: vi.fn(), refresh, error: null }}>
        <App />
      </AuthContext.Provider>
    </MemoryRouter>,
  )
  return refresh
}

afterEach(() => {
  cleanup()
  request.mockReset()
  vi.unstubAllGlobals()
  localStorage.removeItem('htri.sidebar.compact')
})

it.each([
  ['planner', 'operations,containers,dossiers,bookings'],
  ['data_entry', 'customers,containers,dossiers,bookings'],
  ['dispatcher', 'operations,vehicles,drivers,containers'],
  ['fleet_manager', 'vehicles,drivers,maintenance-interventions,articles'],
] as const)('only fetches permitted resources for %s', async (role, endpoints) => {
  request.mockImplementation(async () => Response.json({ count: 0, results: [] }))
  mount([role])
  await waitFor(() => expect(request).toHaveBeenCalledTimes(4))
  expect(request.mock.calls.map(([url]) => url)).toEqual(endpoints.split(',').map(id => '/api/v1/' + id + '/'))
  expect(await screen.findAllByText('Aucune donnée à afficher.')).toHaveLength(2)
  if (role !== 'planner') expect(screen.queryByText('Nouvelle opération')).toBeNull()
})

it('handles combined roles and superusers without granting roleless users access', () => {
  expect(dashboardMetrics(user([]))).toEqual([])
  expect(dashboardMetrics(user(['fleet_manager', 'planner', 'data_entry']))).toEqual(dashboardMetrics(user([], true)))
})

it('labels partial samples and renders the real full count separately', async () => {
  request.mockImplementation(async () => Response.json({ count: 52, results: [
    { bt_number: 'DEMO-AZIZ-1', status_label: 'Terminée' },
  ] }))
  mount(['planner'])
  expect(await screen.findByText('Première page · 1 sur 52')).toBeTruthy()
  expect(screen.getByText('DEMO-AZIZ-1')).toBeTruthy()
  expect(screen.getAllByText('52')).toHaveLength(4)
  fireEvent.click(screen.getByLabelText('Réduire le menu'))
  expect(localStorage.getItem('htri.sidebar.compact')).toBe('1')
  fireEvent.click(screen.getByLabelText('Développer le menu'))
  expect(localStorage.getItem('htri.sidebar.compact')).toBe('0')
})

it('retries failed requests without treating a network failure as zero', async () => {
  request.mockRejectedValueOnce(new TypeError()).mockImplementation(async () =>
    Response.json({ count: 0, results: [] }))
  mount(['planner'])
  expect(await screen.findByText('Indisponible')).toBeTruthy()
  fireEvent.click(screen.getByText('Réessayer'))
  await waitFor(() => expect(request).toHaveBeenCalledTimes(8))
  expect(screen.queryByRole('alert')).toBeNull()
})

it('does not end a session on a business permission refusal', async () => {
  request.mockImplementation(async () => Response.json({ code: 'permission_denied' }, { status: 403 }))
  const refresh = mount(['planner'])
  await screen.findByRole('alert')
  expect(refresh).not.toHaveBeenCalled()
})

it('uses Tunisian time and supports incomplete records', () => {
  const data = previewRows('operations', { count: 1, results: [{ planned_start_at: '2026-01-01T11:00:00Z' }] })
  expect(data[0][3]).toContain('12:00')
  expect(data[0][4]).toBe('—')
})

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
function mount(roles: BusinessRole[], superuser = false) {
  const refresh = vi.fn()
  vi.stubGlobal('fetch', request)
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AuthContext.Provider value={{ user: user(roles, superuser), status: 'authenticated', pending: null,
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

it('shows only operational planner links and opens the first-use guide', async () => {
  request.mockImplementation(async () => Response.json({ count: 0, results: [] }))
  mount(['planner'])
  await screen.findByText(/Aucun voyage en cours/)
  expect(request.mock.calls.map(([url]) => url)).toEqual(['/api/v1/planning/tracking/?tab=active&page=1&search='])
  for (const title of ['Opérations', 'Nouvelle opération', 'Logistique']) {
    expect(screen.queryByRole('link', { name: title })).toBeNull()
  }
  fireEvent.click(screen.getByText('Guide de première utilisation'))
  expect(screen.getByText('Valider.').closest('details')?.open).toBe(true)
})

it('tracks grouped completions and separates parked containers from expected arrivals', async () => {
  const counts = { active: 3, finished: 1, park: 1, incoming: 0, planned: 2 }
  const item = { id: 1, container_number: 'DEMO-AZIZ-021', stage: 'DELIVERED', ended_at: '2027-01-04T11:00:00Z' }
  const row = { id: 8, load: 8, priority: 1, items: [item, { ...item, id: 2, container_number: 'DEMO-AZIZ-022' }] }
  request.mockImplementation(async url => {
    const results = String(url).includes('tab=finished') ? [row] : String(url).includes('tab=park') ?
      [{ ...row, items: [{ ...item, stage: 'PARKED', parked_at: '2027-01-04T10:00:00Z', ended_at: null }] }] : []
    return Response.json({ counts, count: results.length, results })
  })
  mount(['planner'])
  await screen.findByText(/Aucun voyage en cours/)
  fireEvent.click(screen.getByRole('button', { name: /Voyages terminés/ }))
  await screen.findByText('Groupage · 2 × 20 pieds')
  expect(screen.getAllByText('Livré au port')).toHaveLength(2)
  expect(screen.getAllByText(/Fin · .*12:00/)).toHaveLength(2)
  fireEvent.click(screen.getByRole('button', { name: /Au parc HTRI/ }))
  expect((await screen.findByText('Au parc plein')).getAttribute('data-tone')).toBe('purple')
  expect(screen.getByText('Sortie à programmer')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Rechercher dans le suivi'), { target: { value: 'DEMO-AZIZ-021' } })
  await waitFor(() => expect(request.mock.calls.at(-1)?.[0]).toContain('tab=park&page=1&search=DEMO-AZIZ-021'))
})

it('opens the monthly cost dashboard for fleet managers', async () => {
  request.mockResolvedValueOnce(Response.json({ totals: { total: '251.123' }, choices: {}, ledger: [], vehicles: [] }))
  mount(['fleet_manager'])
  await screen.findByText('251.123')
  expect(request.mock.calls[0][0]).toMatch(/^\/api\/v1\/fleet-costs\/\?month=\d{4}-\d{2}$/)
  expect(screen.queryByText('Nouvelle opération')).toBeNull()
})

it('opens the read-only dossier dashboard for the director', async () => {
  request.mockResolvedValueOnce(Response.json({ count: 0, results: [], summary: {} }))
  mount(['director'])
  await screen.findByRole('heading', { name: 'Vue d’ensemble' })
  await screen.findByText(/Aucun dossier import ou export à suivre/)
  expect(request).toHaveBeenCalledOnce()
  expect(request.mock.calls[0][0]).toBe('/api/v1/dossier-monitoring/direction/?view=dossiers&page=1')
  expect(screen.queryByText('Préparer un dossier')).toBeNull()
})

it('opens the dispatch workspace without querying commercial data', async () => {
  request.mockImplementation(async () => Response.json({ count: 0, results: [], counts: {} }))
  mount(['dispatcher'])
  await screen.findByRole('heading', { name: 'Exécution des voyages' })
  expect(screen.queryByRole('link', { name: 'Opérations' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Logistique' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Chauffeurs' })).toBeTruthy()
  fireEvent.click(screen.getByText('Guide de première utilisation'))
  expect(screen.getByText('Gérer les chauffeurs.').closest('details')?.open).toBe(true)
  await waitFor(() => expect(request).toHaveBeenCalledOnce())
  expect(request.mock.calls[0][0]).toMatch(/^\/api\/v1\/dispatch\//)
})

it('handles combined roles and superusers without granting roleless users access', () => {
  expect(dashboardMetrics(user([]))).toEqual([])
  expect(dashboardMetrics(user(['fleet_manager', 'planner', 'data_entry']))).toEqual(dashboardMetrics(user([], true)))
})

it('labels partial samples and renders the real full count separately', async () => {
  request.mockImplementation(async () => Response.json({ count: 52, results: [
    { bt_number: 'DEMO-AZIZ-1', status_label: 'Terminée' },
  ] }))
  mount(['planner', 'coordinator'])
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
  mount(['planner', 'coordinator'])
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

it('loads only the five entry resources and previews records without transport tracking', async () => {
  request.mockImplementation(async () => Response.json({ count: 62, results: Array.from({ length: 8 }, (_, id) => ({
    id, booking_reference: 'DEMO-AZIZ-B' + id, name: 'DEMO-AZIZ-C' + id, dossier_reference: 'DEMO-AZIZ-D' + id,
    container_number: 'DEMO-AZIZ-N' + id, seal_number: 'DEMO-AZIZ-S' + id, status_label: 'Chargé',
    created_at: '2026-01-01T23:30:00Z',
  })) }))
  mount(['data_entry'])
  expect(await screen.findByText('DEMO-AZIZ-B4')).toBeTruthy()
  expect(screen.queryByText('DEMO-AZIZ-B5')).toBeNull()
  expect(screen.getByText('Scellé DEMO-AZIZ-S3')).toBeTruthy()
  expect(screen.queryByText('Scellé DEMO-AZIZ-S4')).toBeNull()
  expect(screen.getAllByText('62')).toHaveLength(4)
  for (const label of ['Clients', 'Dossiers', 'Conteneurs', 'Bookings']) {
    fireEvent.click(screen.getByRole('button', { name: new RegExp(label + ' 62') }))
    expect(screen.getAllByText(/02.01.2026.*00:30/)).toHaveLength(5)
    expect(screen.queryByText('Chargé')).toBeNull()
  }
  expect(request.mock.calls.map(([url]) => url)).toEqual(
    ['customers', 'dossiers', 'bookings', 'containers', 'booking-containers'].map(key => '/api/v1/' + key + '/'))
})

it('keeps other previews available when the entry API rejects one request', async () => {
  request.mockResolvedValueOnce(Response.json({ code: 'permission_denied' }, { status: 403 }))
    .mockImplementation(async () => Response.json({ count: 0, results: [] }))
  const refresh = mount(['data_entry'])
  expect(screen.getAllByText('Chargement…').length).toBeGreaterThan(0)
  expect((await screen.findByRole('alert')).textContent).toContain('Accès refusé')
  expect(refresh).not.toHaveBeenCalled()
  expect(screen.getAllByText('Aucune donnée à afficher.')).toHaveLength(2)
  fireEvent.click(screen.getByText('Réessayer'))
  await waitFor(() => expect(screen.getAllByText('0')).toHaveLength(4))
  expect(request).toHaveBeenCalledTimes(10)
})

it.each([false, true])('keeps the shared dashboard for mixed roles or superuser (%s)', async superuser => {
  request.mockImplementation(async () => Response.json({ count: 0, results: [] }))
  mount(superuser ? ['data_entry'] : ['data_entry', 'planner'], superuser)
  await waitFor(() => expect(request).toHaveBeenCalledTimes(4))
  expect(screen.queryByText('Préparer un dossier')).toBeNull()
  expect(screen.getByText('Actions rapides')).toBeTruthy()
})

function fillImport() {
  fireEvent.click(screen.getByText('Import'))
  for (const label of [/Téléphone de contact/, /Lieu de livraison/, /Compagnie maritime/, /Lieu de restitution/]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value: 'DEMO-AZIZ-X' } })
  }
  fireEvent.change(screen.getByLabelText(/Prix total/), { target: { value: '100' } })
  fireEvent.change(screen.getByLabelText(/Arrivée au port/), { target: { value: '2027-01-12T10:00' } })
}

it('keeps the multi-container worksheet in memory without sending a business write', async () => {
  request.mockImplementation(async () => Response.json({ count: 0, results: [] }))
  const print = vi.spyOn(window, 'print').mockImplementation(() => {})
  mount(['data_entry'])
  await waitFor(() => expect(request).toHaveBeenCalledTimes(5))
  fireEvent.click(screen.getByText('Préparer un dossier'))
  fireEvent.click(screen.getByText('Nouveau client'))
  fillImport()
  fireEvent.click(screen.getByText('Ajouter un conteneur'))
  for (const label of [/Nom du client/, /Référence dossier/, /Référence booking/, /N° conteneur/]) {
    for (const input of screen.getAllByLabelText(label)) fireEvent.change(input, { target: { value: 'DEMO-AZIZ-1' } })
  }
  fireEvent.click(screen.getByText('Imprimer le brouillon'))
  expect(print).not.toHaveBeenCalled()
  fireEvent.change(screen.getAllByLabelText(/N° conteneur/)[1], { target: { value: 'DEMO-AZIZ-2' } })
  fireEvent.click(screen.getByText('Masquer la fiche'))
  fireEvent.click(screen.getByText('Préparer un dossier'))
  expect(screen.getByDisplayValue('DEMO-AZIZ-2')).toBeTruthy()
  fireEvent.click(screen.getByText('Imprimer le brouillon'))
  expect(print).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByLabelText('Retirer le conteneur 1'))
  expect(screen.getAllByLabelText(/N° conteneur/)).toHaveLength(1)
  expect(request).toHaveBeenCalledTimes(5)
  expect(request.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true)
  print.mockRestore()
})

it('refreshes all five resources on save and starts the next dossier empty', async () => {
  document.cookie = 'csrftoken=DEMO-AZIZ-token'
  try {
    request.mockImplementation(async (url, options) => {
      if (options?.method === 'POST') return Response.json({
        customer: { name: 'DEMO-AZIZ-X' }, dossier: { id: 1, dossier_reference: 'DEMO-AZIZ-X',
          transport: { ...JSON.parse(String(options.body)).transport, expected_quantity: 1, next_step: 'PLANNING' } },
        booking: { booking_reference: 'DEMO-AZIZ-X' }, booking_containers: [{ id: 1, container_number: 'DEMO-AZIZ-X' }],
      }, { status: 201 })
      return Response.json({ count: String(url).includes('?') ? 0 : 2, results: [] })
    })
    mount(['data_entry'])
    await waitFor(() => expect(request).toHaveBeenCalledTimes(5))
    fireEvent.click(screen.getByText('Préparer un dossier'))
    fireEvent.click(screen.getByText('Nouveau client'))
    fillImport()
    for (const label of [/Nom du client/, /Référence dossier/, /Référence booking/, /N° conteneur/]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value: 'DEMO-AZIZ-X' } })
    }
    fireEvent.click(screen.getByText('Enregistrer le dossier'))
    await screen.findByText('Dossier enregistré avec succès')
    await waitFor(() => expect(request.mock.calls.slice(-5).map(([url]) => url))
      .toEqual(request.mock.calls.slice(0, 5).map(([url]) => url)))
    fireEvent.click(screen.getByText('Nouveau dossier'))
    await screen.findByText('Aucun client enregistré.')
    expect(screen.queryByDisplayValue('DEMO-AZIZ-X')).toBeNull()
  } finally { document.cookie = 'csrftoken=; Max-Age=0' }
})

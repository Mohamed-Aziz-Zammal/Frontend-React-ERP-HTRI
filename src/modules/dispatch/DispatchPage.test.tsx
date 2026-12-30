// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { DispatchPage } from './DispatchPage'

const request = vi.fn<typeof fetch>()
const trip = { id: 12, bt: 'BT-2027-000012', start: '2027-01-12T09:00:00+01:00', status: 'PLANNED' }
const item = { id: 8, current: trip, container_number: 'DEMO-AZIZ-C', customer: 'DEMO-AZIZ-Client',
  appointment: trip.start, vessel_at: trip.start, flow: 'EXPORT', route: 'DIRECT', stage: 'READY',
  grouped: true, load: 2, priority: 1, label: 'À affecter' }
const pool = { total: 2, available: 1, maintenance: 0, entries: [
  { id: 6, label: 'DEMO-AZIZ-Available', reason: null }, { id: 3, label: 'DEMO-AZIZ-Busy', reason: 'En voyage' },
] }
function mount(path = '/dispatch?item=8', parkOnly = false) {
  vi.stubGlobal('fetch', request)
  document.cookie = 'csrftoken=DEMO-AZIZ-token'
  render(<MemoryRouter initialEntries={[path]}><DispatchPage parkOnly={parkOnly} /></MemoryRouter>)
}
afterEach(() => {
  cleanup()
  request.mockReset()
  vi.unstubAllGlobals()
  document.cookie = 'csrftoken=; Max-Age=0'
})

it('checks all three resources and sends a grouped assignment with CSRF', async () => {
  request.mockResolvedValueOnce(Response.json(item))
    .mockResolvedValueOnce(Response.json({ driver: pool, vehicle: pool, trailer: pool }))
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(Response.json({ ...item, next: 'TO_DEPOT', next_label: 'En route vers le dépôt',
      current: { ...trip, driver: 'DEMO-AZIZ-Available', status: 'ASSIGNED' } }))
  mount()
  fireEvent.change(await screen.findByLabelText(/Fin prévue/), { target: { value: '2027-01-12T13:00' } })
  await screen.findByLabelText('Chauffeur')
  expect(screen.queryByText(/DEMO-AZIZ-Busy/)).toBeNull()
  fireEvent.click(screen.getByLabelText(/uniquement les disponibles/))
  expect((screen.getAllByText(/DEMO-AZIZ-Busy/)[0] as HTMLOptionElement).disabled).toBe(true)
  for (const key of ['Chauffeur', 'Camion', 'Remorque']) {
    fireEvent.change(screen.getByLabelText(key), { target: { value: '6' } })
  }
  fireEvent.click(screen.getByText('Confirmer l’affectation'))
  await screen.findByText(/Démarrer/)
  const [url, opts] = request.mock.calls[2]
  expect(url).toBe('/api/v1/dispatch/8/assign/')
  expect(new Headers(opts?.headers).get('X-CSRFToken')).toBe('DEMO-AZIZ-token')
  expect(JSON.parse(String(opts?.body))).toEqual({ operation_id: 12, driver: 6, vehicle: 6, trailer: 6,
    start: '2027-01-12T09:00', end: '2027-01-12T13:00' })
})

it('submits only the next server-provided step and refreshes the history', async () => {
  const state = { ...item, stage: 'LOADING', label: 'En chargement', next: 'LOADED', next_label: 'Chargé',
    current: { ...trip, status: 'IN_PROGRESS', driver: 'DEMO-AZIZ-Driver' } }
  request.mockResolvedValueOnce(Response.json(state)).mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(Response.json({ ...state, stage: 'LOADED', label: 'Chargé', next: 'TO_PORT',
      next_label: 'En route vers le port', events: [
        { id: 9, user: 'DEMO-AZIZ-Ali', bt: trip.bt, at: trip.start, description: 'Chargé' },
      ] }))
  mount()
  fireEvent.click(await screen.findByText('Confirmer · Chargé'))
  await screen.findByText(/DEMO-AZIZ-Ali/)
  expect(request.mock.calls[1][0]).toBe('/api/v1/dispatch/8/advance/')
  expect(JSON.parse(String(request.mock.calls[1][1]?.body))).toEqual({ expected: 'LOADED' })
  expect(screen.getByText(/Confirmer · En route vers le port/)).toBeTruthy()
})

it('allows park departure planning without dispatch controls', async () => {
  request.mockResolvedValueOnce(Response.json({ count: 1, results: [{
    ...item, stage: 'PARKED', parked_at: trip.start, park_minutes: 75, vessel_minutes: 80,
  }] })).mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(Response.json({ count: 0, results: [] }))
  mount('/park', true)
  const input = await screen.findByLabelText(/Départ du parc/)
  expect(screen.queryByText('Affecter')).toBeNull()
  expect(screen.getByText(/1 h 15 min/)).toBeTruthy()
  fireEvent.change(input, { target: { value: '2027-01-13T10:00' } })
  fireEvent.click(screen.getByText('Programmer la sortie'))
  await screen.findByText(/Sortie programmée/)
  expect(request.mock.calls[1][0]).toBe('/api/v1/dispatch/8/departure/')
})

it('records a bonus against the first BT even after a driver change', async () => {
  const detail = { ...item, current: { ...trip, status: 'COMPLETED', driver: 'DEMO-AZIZ-Second' },
    previous: { ...trip, id: 11, bt: 'BT-2027-000011', status: 'COMPLETED', driver: 'DEMO-AZIZ-First' } }
  request.mockResolvedValueOnce(Response.json(detail)).mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(Response.json(detail))
  mount()
  fireEvent.click(await screen.findByText('Ajouter une prime chauffeur'))
  fireEvent.change(screen.getByLabelText(/Voyage et chauffeur/), { target: { value: '11' } })
  fireEvent.change(screen.getByLabelText(/Montant/), { target: { value: '12,345' } })
  fireEvent.change(screen.getByLabelText('Motif'), { target: { value: 'Découché' } })
  fireEvent.click(screen.getByText('Enregistrer la prime'))
  await screen.findByText('Prime enregistrée.')
  const body = JSON.parse(String(request.mock.calls[1][1]?.body))
  expect(body.operation_id).toBe(11)
  expect(body.amount).toBe('12.345')
  expect(body.request_id).toBeTruthy()
})

it('displays the server total and driver details for the chosen week', async () => {
  request.mockResolvedValueOnce(Response.json({ count: 0, results: [], counts: {} }))
    .mockResolvedValueOnce(Response.json({ start: '2027-01-04', end: '2027-01-10', total: '0.000', drivers: [] }))
    .mockResolvedValueOnce(Response.json({ start: '2027-01-11', end: '2027-01-17', total: '40.010', drivers: [
      { id: 2, driver: 'DEMO-AZIZ-Driver', count: 1, total: '40.010',
        entries: [{ id: 1, bt: trip.bt, date: '2027-01-13', reason: 'Découché', amount: '40.010' }] },
    ] }))
  mount('/dispatch')
  await screen.findByText(/Aucun conteneur/)
  fireEvent.click(screen.getByText('Primes de la semaine'))
  await screen.findByText('Aucune prime cette semaine.')
  fireEvent.change(screen.getByLabelText('Semaine du'), { target: { value: '2027-01-13' } })
  await waitFor(() => expect(request.mock.calls[2][0]).toBe('/api/v1/dispatch/weekly/?day=2027-01-13'))
  fireEvent.click(await screen.findByText(/DEMO-AZIZ-Driver/))
  expect(screen.getByText('Découché')).toBeTruthy()
})

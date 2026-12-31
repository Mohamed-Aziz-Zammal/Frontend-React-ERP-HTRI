// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MonitoringPage } from './MonitoringPage'
import { DirectorDashboard } from './DirectorDashboard'

const request = vi.fn<typeof fetch>()
const row = {
  id: 7, reference: 'DEMO-AZIZ-D', customer: 'DEMO-AZIZ-Client', booking: 'DEMO-AZIZ-B',
  flow: 'EXPORT', total: 6, remaining: 2, completed: 4, percent: '66.67', unregistered: 1, parked: 1,
  total_price: '850.125', state: 'running', location: 'DEMO-AZIZ-Tunis', vessel_at: '2027-02-22T09:00:00Z',
}
const board = { count: 1, results: [row], as_of: row.vessel_at, summary: { dossiers: 1, running: 1,
  open: 1, waiting: 0, finished: 0, containers: 6, at_park: 1, remaining: 2, delivered: 4, park: 1, late: 0 } }
const parked = { id: 11, number: 'DEMO-AZIZ-C5', label: 'Au parc HTRI', stage: 'PARKED', route: 'PARK',
  priority: 2, parked_at: row.vessel_at, trips: [{ bt: 'BT-2027-000003', driver: 'DEMO-AZIZ-First', ended: row.vessel_at },
    { bt: 'BT-2027-000004', driver: 'DEMO-AZIZ-Next' }],
  events: [{ id: 16, description: 'DEMO-AZIZ-Arrivée', user: 'DEMO-AZIZ-Ali', at: row.vessel_at }] }
const detail = { ...row, distribution: { 'Au parc HTRI': 1, 'Livré au port': 4 },
  containers: [parked, ...[1, 2, 3, 4].map(id => ({ id, number: 'DEMO-AZIZ-C' + id,
    trips: [], events: [], label: 'Livré au port', finished: true }))] }

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  request.mockReset()
})

it('shows server counts, outstanding numbers and both trips of a parked container', async () => {
  vi.stubGlobal('fetch', request)
  request.mockResolvedValueOnce(Response.json(board)).mockResolvedValueOnce(Response.json(detail))
  render(<MonitoringPage commercial />)
  await screen.findByText('4 / 6')
  expect(screen.getByRole('progressbar').getAttribute('value')).toBe('66.67')
  fireEvent.click(screen.getByRole('button', { name: 'Ouvrir DEMO-AZIZ-D' }))
  await screen.findByText('850.125 TND')
  expect(screen.getByText(/Numéros à renseigner : 1/)).toBeTruthy()
  fireEvent.click(screen.getByText('Au parc HTRI (1)'))
  expect(screen.queryByText('DEMO-AZIZ-C1')).toBeNull()
  fireEvent.click(screen.getByText(parked.number))
  expect(screen.getByText(/DEMO-AZIZ-First/)).toBeTruthy()
  expect(screen.getByText('DEMO-AZIZ-Arrivée')).toBeTruthy()
  expect(request.mock.calls[1][0]).toBe('/api/v1/dossier-monitoring/7/')
  expect(request.mock.calls.every(([, opts]) => opts?.method === 'GET')).toBe(true)
})

it('filters by flow and status and keeps commercial details off the planner screen', async () => {
  vi.stubGlobal('fetch', request)
  request.mockImplementation(async url => Response.json(String(url).endsWith('/7/') ? detail : board))
  render(<MonitoringPage commercial={false} />)
  await screen.findByText('4 / 6')
  fireEvent.click(screen.getByText('Import'))
  await waitFor(() => expect(request.mock.calls.at(-1)?.[0]).toBe('/api/v1/dossier-monitoring/?page=1&flow=IMPORT'))
  fireEvent.change(screen.getByLabelText('Filtrer les dossiers'), { target: { value: 'open' } })
  await waitFor(() => expect(request.mock.calls.at(-1)?.[0]).toContain('flow=IMPORT&state=open'))
  fireEvent.click(await screen.findByRole('button', { name: 'Ouvrir DEMO-AZIZ-D' }))
  await screen.findByText('Suivi des conteneurs')
  expect(screen.queryByText(/850.125/)).toBeNull()
  expect(screen.queryByText('Primes chauffeurs')).toBeNull()
  fireEvent.click(screen.getByText('Retour aux dossiers'))
  expect((screen.getByLabelText('Filtrer les dossiers') as HTMLSelectElement).value).toBe('open')
})

it('explains the scope when no transport dossiers exist', async () => {
  vi.stubGlobal('fetch', request)
  request.mockResolvedValueOnce(Response.json({ count: 0, results: [], summary: {} }))
  render(<MonitoringPage commercial />)
  await screen.findByText(/anciens dossiers sans flux/)
  request.mockResolvedValueOnce(Response.json({ count: 0, results: [], summary: {} }))
  fireEvent.click(screen.getByText('Import'))
  await screen.findByText('Aucun dossier dans cette sélection.')
})

it('keeps the director in the selected park view after checking a dossier and its instructions', async () => {
  vi.stubGlobal('fetch', request)
  const line = { ...parked, load: 9, dossier: row.id, reference: row.reference, customer: row.customer,
    booking: row.booking, flow: row.flow, vessel_at: row.vessel_at, exit_at: row.vessel_at }
  const summary = { ...board.summary, active: 1, completed: 2, registered_count: 5, missing: 1, soon: 1, ready: 1 }
  request.mockImplementation(async url => {
    const path = String(url)
    if (path.endsWith('/7/')) return Response.json({ ...detail, customer_instructions: 'DEMO-AZIZ-Propre' })
    if (path.includes('view=park')) return Response.json({ ...board, summary, kind: 'items', results: [{ id: 1, items: [line] }] })
    return Response.json({ ...board, summary, kind: 'dossiers' })
  })
  render(<DirectorDashboard />)
  await screen.findByText('4 / 6')
  fireEvent.click(screen.getByRole('button', { name: /Au parc HTRI/ }))
  await screen.findByText('Au parc plein')
  expect(screen.getByText('Sortie prévue · 22/02/2027 10:00')).toBeTruthy()
  fireEvent.click(screen.getByText('Voir le dossier'))
  await screen.findByText(/DEMO-AZIZ-Propre/)
  expect(screen.queryByText('Programmer la sortie')).toBeNull()
  fireEvent.click(screen.getByText('Retour au tableau'))
  await screen.findByText('Au parc plein')
  expect(request.mock.calls.at(-1)?.[0]).toContain('view=park')
  expect(request.mock.calls.every(([, opts]) => opts?.method === 'GET')).toBe(true)
})

it('checks a group, container list and deadline from the director counters', async () => {
  vi.stubGlobal('fetch', request)
  const summary = { ...board.summary, active: 1, completed: 0, registered_count: 5, soon: 1 }
  const line = { ...parked, load: 3, dossier: 7 }
  request.mockImplementation(async url => {
    const path = String(url)
    if (path.includes('view=active')) return Response.json({ ...board, summary, kind: 'journeys',
      results: [{ id: 3, items: [line, { ...line, id: 12, number: 'DEMO-AZIZ-C6' }] }] })
    if (path.includes('view=containers')) return Response.json({ ...board, summary, kind: 'containers', results: [line] })
    return Response.json({ ...board, summary, kind: 'dossiers' })
  })
  render(<DirectorDashboard />)
  await screen.findByText('4 / 6')
  fireEvent.click(screen.getByRole('button', { name: /Voyages en cours/ }))
  await screen.findByText(/Groupage 2 × 20 pieds/)
  expect(screen.getAllByText('Au parc plein')).toHaveLength(2)
  fireEvent.click(screen.getByRole('button', { name: /Conteneurs prévus/ }))
  await screen.findByText('Conteneurs enregistrés · 1')
  fireEvent.click(screen.getByRole('button', { name: /Navire sous 24 h/ }))
  await screen.findByText('Navire sous 24 h · 1')
  expect(request.mock.calls.at(-1)?.[0]).toContain('view=soon')
})

it('reports permission failures and can retry', async () => {
  vi.stubGlobal('fetch', request)
  request.mockResolvedValueOnce(Response.json({ code: 'permission_denied' }, { status: 403 }))
    .mockResolvedValueOnce(Response.json(board))
  render(<MonitoringPage commercial />)
  await screen.findByRole('alert')
  fireEvent.click(screen.getByText('Actualiser'))
  await screen.findByText('4 / 6')
})

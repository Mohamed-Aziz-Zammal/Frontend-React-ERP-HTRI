// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { PlanningPage } from './PlanningPage'
import { MemoryRouter } from 'react-router'

const request = vi.fn<typeof fetch>()
const first = { id: 10, container_number: 'DEMO-AZIZ-C1', flow: 'EXPORT', container_type: '20 GP',
  customer: 'DEMO-AZIZ-Client', appointment: '2027-01-12T09:00:00+01:00', can_pair: true,
  booking_reference: 'DEMO-AZIZ-B', bt_number: 'BT-2027-000010', item_id: 21, approved: false }
const second = { ...first, id: 11, item_id: 22, container_number: 'DEMO-AZIZ-C2', bt_number: 'BT-2027-000011' }
const third = { ...first, id: 12, container_number: 'DEMO-AZIZ-C3', can_pair: false, container_type: '40 HC' }
const load = { id: 42, priority: 3, route: 'PARK', items: [first, second], sent_at: null }
const partial = { ...load, items: [{ ...first, approved: true }, second] }
const sent = { ...load, items: load.items.map(row => ({ ...row, approved: true })), sent_at: first.appointment }
const page = (...results: unknown[]) => Response.json({ count: results.length, results })

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  request.mockReset()
  document.cookie = 'csrftoken=; Max-Age=0'
})

it('groups two 20 foot containers and approves each before sending', async () => {
  vi.stubGlobal('fetch', request)
  document.cookie = 'csrftoken=DEMO-AZIZ-test'
  request.mockResolvedValueOnce(page(first, second, third)).mockResolvedValueOnce(Response.json(load, { status: 201 }))
    .mockResolvedValueOnce(page(load)).mockResolvedValueOnce(Response.json(partial)).mockResolvedValueOnce(page(partial))
    .mockResolvedValueOnce(Response.json(sent)).mockResolvedValueOnce(page())
  render(<PlanningPage />)
  fireEvent.click(await screen.findByLabelText('Sélectionner ' + first.container_number))
  expect((screen.getByLabelText('Sélectionner ' + third.container_number) as HTMLInputElement).disabled).toBe(true)
  fireEvent.click(screen.getByLabelText('Sélectionner ' + second.container_number))
  fireEvent.change(screen.getByLabelText('Priorité'), { target: { value: '3' } })
  fireEvent.change(screen.getByLabelText('Trajet'), { target: { value: 'PARK' } })
  fireEvent.click(screen.getByText('Grouper les deux conteneurs'))
  fireEvent.click((await screen.findAllByText('Valider ce conteneur'))[0])
  fireEvent.click(await screen.findByText('Valider et envoyer à Ali'))
  await screen.findByText('Voyage transmis à Ali.')
  await waitFor(() => expect(request).toHaveBeenCalledTimes(7))
  const writes = request.mock.calls.filter(([, opts]) => opts?.method === 'POST')
  expect(writes.map(([url]) => url)).toEqual(['/api/v1/planning/', '/api/v1/planning/42/approve/', '/api/v1/planning/42/approve/'])
  expect(writes.map(([, opts]) => JSON.parse(String(opts?.body)))).toEqual([
    { priority: 3, route: 'PARK', selections: [first, second].map(({ id, appointment }) => ({ id, appointment })) },
    { item_id: 21 }, { item_id: 22 },
  ])
  expect(new Headers(writes[0][1]?.headers).get('X-CSRFToken')).toBe('DEMO-AZIZ-test')
})

it('shows the effective route and stage of each container in a sent pair', async () => {
  vi.stubGlobal('fetch', request)
  request.mockResolvedValueOnce(page()).mockResolvedValueOnce(page({ ...sent, items: [
    { ...sent.items[0], route: 'DIRECT', stage: 'DELIVERED' },
    { ...sent.items[1], route: 'PARK', stage: 'TO_PARK' },
  ] }))
  render(<PlanningPage />)
  await screen.findByText('Aucun conteneur à préparer.')
  fireEvent.click(screen.getByText('Envoyés à Ali'))
  const firstRow = (await screen.findByText(first.container_number)).closest('.plan-line')
  expect(firstRow?.textContent).toContain('Livré au port')
  expect(firstRow?.textContent).toContain('Direct')
  const secondRow = screen.getByText(second.container_number).closest('.plan-line')
  expect(secondRow?.textContent).toContain('En route vers le parc')
  expect(secondRow?.textContent).toContain('Via parc HTRI')
})

it('shows both routes to the dispatcher when a grouped load is rerouted', async () => {
  vi.stubGlobal('fetch', request)
  request.mockResolvedValueOnce(page({ ...sent, items: [
    { ...sent.items[0], route: 'DIRECT' }, { ...sent.items[1], route: 'PARK' },
  ] }))
  render(<MemoryRouter><PlanningPage inbox /></MemoryRouter>)
  await screen.findByText('Trajets différents')
  expect(screen.getByText(first.container_number).closest('.plan-line')?.textContent).toContain('Direct')
  expect(screen.getByText(second.container_number).closest('.plan-line')?.textContent).toContain('Via parc HTRI')
})

it('shows the dispatcher a single read-only load with its two BTs', async () => {
  vi.stubGlobal('fetch', request)
  request.mockResolvedValueOnce(page(sent))
  render(<MemoryRouter><PlanningPage inbox /></MemoryRouter>)
  await screen.findByText('Groupage · 2 × 20 pieds')
  expect(screen.getByText('Via parc HTRI')).toBeTruthy()
  expect(screen.getByText(first.bt_number)).toBeTruthy()
  expect(screen.getByText(second.bt_number)).toBeTruthy()
  expect(screen.queryByText('Reclasser')).toBeNull()
  expect(request.mock.calls[0][0]).toBe('/api/v1/dispatch-inbox/?page=1')
})

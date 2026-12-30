// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { LogisticsPage } from './LogisticsPage'

const row = {
  id: 4, booking: 7, customer: 3, customer_name: 'DEMO-AZIZ-Client', dossier_reference: 'DEMO-AZIZ-D',
  booking_reference: 'DEMO-AZIZ-B', created_at: '2026-01-01T23:30:00Z', is_locked: false,
}
const link = { id: 9, booking: 7, container_number: 'DEMO-AZIZ-N', seal_number: 'DEMO-AZIZ-S' }
const request = vi.fn<typeof fetch>()
const page = (item: unknown) => Response.json({ count: 1, results: [item] })
const click = (label: string) => fireEvent.click(screen.getByRole('button', { name: label }))
function start(editor = true, admin = false, tab = 'dossiers') {
  render(<MemoryRouter initialEntries={['/logistics?tab=' + tab]}>
    <LogisticsPage editor={editor} admin={admin} />
  </MemoryRouter>)
}

beforeEach(() => {
  document.cookie = 'csrftoken=DEMO-AZIZ-test'
  vi.stubGlobal('fetch', request)
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
  request.mockImplementation(async path => {
    const url = String(path)
    if (url.includes('booking-containers/')) return page(link)
    if (url.includes('customers/')) return Response.json({ name: row.customer_name, phone: '71 000 001' })
    if (url.includes('bookings/')) return page({ ...row, id: 7, dossier: 4 })
    return url.includes('?') ? page(row) : Response.json(row)
  })
})

afterEach(() => {
  cleanup()
  request.mockReset()
  vi.unstubAllGlobals()
  document.cookie = 'csrftoken=; Max-Age=0'
})

it('searches both lists on the server and switches tabs without dropping the query', async () => {
  start()
  await screen.findByText('02/01/2026')
  fireEvent.change(screen.getByLabelText('Recherche globale'), { target: { value: ' SC & # ' } })
  await waitFor(() => expect(request.mock.calls.map(([url]) => url)).toContain('/api/v1/dossiers/?page=1&search=SC+%26+%23'))
  fireEvent.click(await screen.findByText('Bookings'))
  expect(request.mock.calls.map(([url]) => url)).toContain('/api/v1/bookings/?page=1&search=SC+%26+%23')
  fireEvent.click(await screen.findByText(row.booking_reference))
  await screen.findByText('Fiche booking')
  await screen.findByText(link.seal_number)
  expect(request.mock.calls.map(([url]) => url)).toContain('/api/v1/booking-containers/?booking=7&page=1')
})

it('reopens an export with its booked quantity before assigning numbers', async () => {
  request.mockImplementation(async path => {
    const url = String(path)
    if (url.includes('booking-containers/')) return Response.json({ count: 0, results: [] })
    if (url.includes('customers/')) return Response.json({ name: row.customer_name })
    if (url.includes('?')) return page(row)
    return Response.json({ ...row, transport: { flow: 'EXPORT', expected_quantity: 6, total_price: '750.125',
      vessel_at: '2027-01-12T09:00:00Z', vessel_name: 'DEMO-AZIZ-Ship', container_type: '40 HC',
      customer_location: 'DEMO-AZIZ-Tunis', contact_phone: '71000000', next_step: 'COORDINATION' } })
  })
  start()
  fireEvent.click(await screen.findByText(row.customer_name))
  await screen.findByText('Export · 6 conteneur(s)')
  expect(screen.getByText('750.125 TND')).toBeTruthy()
  expect(screen.getByText(/DEMO-AZIZ-Ship/).textContent).toContain('10:00')
})

it('keeps the edit after a rejected correction and sends no relationship or status changes', async () => {
  start()
  fireEvent.click(await screen.findByText(row.customer_name))
  await screen.findByText('71 000 001')
  await screen.findByText(link.seal_number)
  click('Modifier')
  fireEvent.change(screen.getByLabelText(/N° de scellé ·/), { target: { value: '' } })
  request.mockResolvedValueOnce(Response.json({ booking_reference: ['Référence déjà utilisée.'] }, { status: 400 }))
  click('Enregistrer')
  await screen.findByText('Référence déjà utilisée.')
  const [url, options] = request.mock.calls.find(([, opts]) => opts?.method === 'PUT')!
  expect(url).toBe('/api/v1/dossiers/4/corrections/')
  expect(JSON.parse(String(options?.body))).toEqual({ dossier_reference: row.dossier_reference,
    original: { dossier_reference: row.dossier_reference, booking_reference: row.booking_reference },
    booking_id: 7, booking_reference: row.booking_reference, seals: [{ id: 9, seal_number: '', original: link.seal_number }] })
  expect((screen.getByLabelText(/N° de scellé ·/) as HTMLInputElement).value).toBe('')
  click('Annuler')
  expect(screen.queryByText(/Supprimer/)).toBeNull()
})

it('keeps contacts and writes off the read-only workspace', async () => {
  start(false, false, 'bookings')
  fireEvent.click(await screen.findByText(row.booking_reference))
  await screen.findByText(link.seal_number)
  expect(request.mock.calls.some(([url]) => String(url).includes('customers/'))).toBe(false)
  expect(screen.queryByText('Modifier')).toBeNull()
})

it('blocks even an administrator when a BT exists', async () => {
  start(true, true)
  const item = await screen.findByText(row.customer_name)
  request.mockResolvedValueOnce(Response.json({ ...row, is_locked: true }))
  fireEvent.click(item)
  await screen.findByText(/lecture seule/)
  await screen.findByText(link.seal_number)
  expect(screen.queryByText('Modifier')).toBeNull()
  expect(screen.queryByText(/Supprimer/)).toBeNull()
})

it('requires confirmation to delete an unlinked dossier as superuser', async () => {
  start(true, true)
  const item = await screen.findByText(row.customer_name)
  request.mockResolvedValueOnce(Response.json({ ...row, booking: null, booking_reference: null }))
  fireEvent.click(item)
  await screen.findByText('Aucun booking associé.')
  click('Supprimer le dossier')
  click('Annuler')
  expect(request.mock.calls.some(([, opts]) => opts?.method === 'DELETE')).toBe(false)
  click('Supprimer le dossier')
  request.mockResolvedValueOnce(new Response(null, { status: 204 }))
  fireEvent.click(within(screen.getByRole('dialog')).getByText('Supprimer'))
  await screen.findByText('Suppression effectuée.')
  expect(request.mock.calls.find(([, opts]) => opts?.method === 'DELETE')?.[0]).toBe('/api/v1/dossiers/4/')
})

const box = {
  id: 39, container_number: 'DEMO-AZIZ-BOX', container_type: '40 HC',
  created_at: '2026-01-01T23:30:00Z', booking_count: 2, status_label: 'Vide au dépôt',
}
const history = [1, 2].map(id => ({
  id, booking_reference: 'DEMO-AZIZ-B' + id, dossier_reference: 'DEMO-AZIZ-D' + id,
  customer_name: 'DEMO-AZIZ-Transit' + id, seal_number: id === 1 ? 'DEMO-AZIZ-Old' : '',
  assigned_at: box.created_at,
}))

function containers(items = history) {
  request.mockImplementation(async path => {
    const url = String(path)
    if (url.includes('booking-containers/')) return Response.json({ count: items.length, results: items })
    if (url.includes('/containers/')) return url.includes('?') ? page(box) : Response.json(box)
    return Response.json({ count: 0, results: [] })
  })
}

it('finds an old seal and displays each booking with its own dossier, client and seal', async () => {
  containers()
  start(true, true, 'containers')
  await screen.findByText(box.container_number)
  fireEvent.change(screen.getByLabelText('Recherche globale'), { target: { value: ' Old ' } })
  fireEvent.click(await screen.findByText(box.container_number))
  const cards = await screen.findAllByRole('article')
  expect(within(cards[0]).getByText('DEMO-AZIZ-Old').tagName).toBe('MARK')
  expect(cards[0].textContent).toContain('DEMO-AZIZ-D1')
  expect(cards[0].textContent).toContain('DEMO-AZIZ-Transit1')
  expect(cards[1].textContent).toContain('Non renseigné')
  expect(cards[1].textContent).toContain('DEMO-AZIZ-B2')
  expect(screen.queryByText(/Modifier|Supprimer|Vide au dépôt/)).toBeNull()
  expect(request.mock.calls.map(([url]) => url)).toContain('/api/v1/containers/?page=1&search=Old')
  expect(request.mock.calls.map(([url]) => url)).toContain('/api/v1/booking-containers/?container=39&page=1')
  expect(request.mock.calls.every(([, options]) => options?.method === 'GET')).toBe(true)
})

it('handles an unassigned container without asking for customer or transport data', async () => {
  containers([])
  start(false, false, 'containers')
  fireEvent.click(await screen.findByText(box.container_number))
  await screen.findByText('Aucun booking associé.')
  expect(request.mock.calls.some(([url]) => /customers|operations|movements/.test(String(url)))).toBe(false)
  click('Fermer la fiche')
  expect(screen.queryByText('Fiche conteneur')).toBeNull()
})

it('paginates associations, retries a failed request and clears selection on tab change', async () => {
  containers()
  start(true, false, 'containers')
  const item = await screen.findByText(box.container_number)
  request.mockResolvedValueOnce(Response.json(box))
  request.mockResolvedValueOnce(Response.json({ count: 26, results: history }))
  fireEvent.click(item)
  await screen.findByText('Page 1 sur 2')
  request.mockResolvedValueOnce(Response.json({}, { status: 404 }))
  click('Page suivante')
  await screen.findByRole('alert')
  expect(request.mock.calls.at(-1)?.[0]).toBe('/api/v1/booking-containers/?container=39&page=2')
  click('Réessayer')
  await screen.findByText('DEMO-AZIZ-Old')
  fireEvent.click(screen.getByText('Dossiers'))
  expect(screen.queryByText('Fiche conteneur')).toBeNull()
})

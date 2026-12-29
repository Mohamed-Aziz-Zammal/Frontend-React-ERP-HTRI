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
    booking_id: 7, booking_reference: row.booking_reference, seals: [{ id: 9, seal_number: '' }] })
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

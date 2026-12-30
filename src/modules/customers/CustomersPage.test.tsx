// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { CustomersPage } from './CustomersPage'

const customer = {
  id: 26, name: 'DEMO-AZIZ-Carthage', code: 'DEMO-AZIZ-42', phone: '71 000 002',
  email: 'demo-aziz@example.test', address: 'Radès', created_at: '2026-01-01T23:30:00Z',
}
const request = vi.fn<typeof fetch>()
const page = { count: 26, results: [customer] }
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

beforeEach(() => {
  document.cookie = 'csrftoken=DEMO-AZIZ-token'
  vi.stubGlobal('fetch', request)
  request.mockImplementation(async url => Response.json(String(url).includes('?') ? page : customer))
  // jsdom lacks the native dialog methods used in Chrome.
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  request.mockReset()
  vi.unstubAllGlobals()
  document.cookie = 'csrftoken=; Max-Age=0'
})

async function open(admin = false) {
  render(<CustomersPage admin={admin} />)
  fireEvent.click(await screen.findByText(customer.name))
  await screen.findByText('Modifier la fiche')
}

it('searches on the server, resets pagination, encodes special characters and ignores stale responses', async () => {
  render(<CustomersPage admin={false} />)
  await screen.findByText(customer.name)
  let finish!: (value: Response) => void
  request.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
  click('Page suivante')
  await waitFor(() => expect(request).toHaveBeenCalledTimes(2))
  expect(request.mock.calls[1][0]).toBe('/api/v1/customers/?page=2')
  change('Rechercher un client', 'test')
  change('Rechercher un client', ' +216 & # ')
  request.mockResolvedValueOnce(Response.json({ count: 0, results: [] }))
  await screen.findByText('Aucun client trouvé.')
  expect(request).toHaveBeenCalledTimes(3)
  expect(request.mock.calls[2][0]).toBe('/api/v1/customers/?page=1&search=%2B216+%26+%23')
  expect(request.mock.calls[1][1]?.signal?.aborted).toBe(true)
  finish(Response.json(page))
  expect(screen.queryByText(customer.name)).toBeNull()
})

it('loads details in Tunis time, cancels edits and hides the delete control for employees', async () => {
  await open()
  expect(request.mock.calls[1][0]).toBe('/api/v1/customers/26/')
  expect(screen.getByText(/02.01.2026.*00:30/)).toBeTruthy()
  expect(screen.queryByText('Supprimer le client')).toBeNull()
  click('Modifier la fiche')
  change('Téléphone', '123')
  click('Annuler')
  expect(screen.getAllByText(customer.phone)).toHaveLength(2)
  expect(request).toHaveBeenCalledTimes(2)
})

it('keeps rejected changes and sends all five fields without read-only fields on PUT', async () => {
  await open()
  click('Modifier la fiche')
  change('Téléphone', '71 111 222')
  request.mockResolvedValueOnce(Response.json({ code: ['Ce code existe déjà.'] }, { status: 400 }))
  click('Enregistrer')
  await screen.findByText('Ce code existe déjà.')
  expect(screen.getByDisplayValue('71 111 222')).toBeTruthy()
  request.mockResolvedValueOnce(Response.json({ ...customer, phone: '71 111 222' }))
  click('Enregistrer')
  await screen.findByText(/ont été mises à jour/)
  const [url, options] = request.mock.calls[3]
  expect(url).toBe('/api/v1/customers/26/')
  expect(options?.method).toBe('PUT')
  expect(new Headers(options?.headers).get('X-CSRFToken')).toBe('DEMO-AZIZ-token')
  expect(JSON.parse(String(options?.body))).toEqual({
    original: { name: customer.name, code: customer.code, phone: customer.phone,
      email: customer.email, address: customer.address },
    name: customer.name, code: customer.code, phone: '71 111 222', email: customer.email, address: customer.address,
  })
  await waitFor(() => expect(request).toHaveBeenCalledTimes(5))
})

it('requires confirmation and keeps protected records visible', async () => {
  await open(true)
  click('Supprimer le client')
  click('Annuler')
  expect(request).toHaveBeenCalledTimes(2)
  click('Supprimer le client')
  request.mockResolvedValueOnce(Response.json({ non_field_errors: ['Suppression impossible.'] }, { status: 400 }))
  click('Supprimer')
  await screen.findByText('Suppression impossible.')
  click('Fermer')
  expect(screen.getByText('Modifier la fiche')).toBeTruthy()
  expect(request).toHaveBeenCalledTimes(3)
})

it('sends one authenticated DELETE and returns to the previous page when its last record disappears', async () => {
  render(<CustomersPage admin />)
  await screen.findByText(customer.name)
  click('Page suivante')
  fireEvent.click(await screen.findByText(customer.name))
  fireEvent.click(await screen.findByText('Supprimer le client'))
  request.mockResolvedValueOnce(new Response(null, { status: 204 }))
  click('Supprimer')
  await screen.findByText('Le client a été supprimé.')
  await waitFor(() => expect(request).toHaveBeenCalledTimes(5))
  const [url, options] = request.mock.calls[3]
  expect(url).toBe('/api/v1/customers/26/')
  expect(options?.method).toBe('DELETE')
  expect(new Headers(options?.headers).get('X-CSRFToken')).toBe('DEMO-AZIZ-token')
  expect(request.mock.calls[4][0]).toBe('/api/v1/customers/?page=1')
  expect(screen.queryByText('Modifier la fiche')).toBeNull()
})

it('recovers from network failure and displays an empty list', async () => {
  request.mockRejectedValueOnce(new TypeError()).mockResolvedValueOnce(Response.json({ count: 0, results: [] }))
  render(<CustomersPage admin={false} />)
  fireEvent.click(await screen.findByText('Réessayer'))
  await screen.findByText('Aucun client enregistré.')
})

it.each([403, 404])('handles detail failure %s without allowing mutations', async status => {
  render(<CustomersPage admin />)
  const row = await screen.findByText(customer.name)
  request.mockResolvedValueOnce(Response.json({}, { status }))
  fireEvent.click(row)
  await screen.findByRole('alert')
  expect(screen.queryByText('Modifier la fiche')).toBeNull()
  expect(screen.queryByText('Supprimer le client')).toBeNull()
})

it('closes the previous record when starting a different search', async () => {
  await open(true)
  change('Rechercher un client', 'DEMO-AZIZ-Other')
  expect(screen.queryByText('Supprimer le client')).toBeNull()
  expect(screen.queryByText('Modifier la fiche')).toBeNull()
})

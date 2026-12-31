// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { FleetPage } from './FleetPage'

const request = vi.fn<typeof fetch>()
const board = {
  totals: { total: '46.325', stock: '700.000' }, ledger: [], vehicles: [], stock: [], deliveries: [], moves: [],
  choices: { vendor: [[2, 'DEMO-AZIZ-V']], article: [[3, 'DEMO-AZIZ-A']], vehicle: [[4, 'DEMO-AZIZ-T']] },
}
beforeEach(() => {
  vi.stubGlobal('fetch', request)
  document.cookie = 'csrftoken=DEMO-AZIZ-test'
})
afterEach(() => {
  cleanup()
  request.mockReset()
  vi.unstubAllGlobals()
  document.cookie = 'csrftoken=; Max-Age=0'
})

function fill(name: string, value: string) {
  fireEvent.change(screen.getByLabelText(name), { target: { value } })
}

it('keeps stock separate, changes month and retries a network error', async () => {
  request.mockResolvedValueOnce(Response.json(board)).mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce(Response.json({ ...board, totals: { total: '22.500' } }))
  render(<MemoryRouter><FleetPage /></MemoryRouter>)
  await screen.findByText('46.325')
  expect(screen.getByText('Hors total')).toBeTruthy()
  fill('Mois du rapport', '2025-01')
  await screen.findByRole('alert')
  expect(screen.queryByText('46.325')).toBeNull()
  fireEvent.click(screen.getByText('Actualiser'))
  await screen.findByText('22.500')
  expect(request.mock.calls.at(-1)?.[0]).toBe('/api/v1/fleet-costs/?month=2025-01')
})

it('submits mixed invoice lines without computing amounts and reloads after validation', async () => {
  request.mockResolvedValueOnce(Response.json(board)).mockResolvedValueOnce(Response.json({ id: 5 }, { status: 201 }))
    .mockResolvedValueOnce(Response.json(board))
  render(<MemoryRouter><FleetPage section="/inventory" /></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: 'Facture' }))
  fill('Fournisseur', '2')
  fill('N° facture', 'DEMO-AZIZ-I')
  fill('Date de facture', '2026-11-01')
  fill('Article', '3')
  fill('Quantité', '3.100')
  fill('Prix unitaire (TND)', '4.123')
  fireEvent.click(screen.getByText('Ajouter une ligne'))
  fireEvent.change(screen.getAllByLabelText('Affectation')[1], { target: { value: 'direct' } })
  fill('Camion', '4')
  fill('Désignation', 'DEMO-AZIZ-Part')
  fireEvent.change(screen.getAllByLabelText('Quantité')[1], { target: { value: '1' } })
  fireEvent.change(screen.getAllByLabelText('Prix unitaire (TND)')[1], { target: { value: '50' } })
  fireEvent.click(screen.getByText('Valider la facture'))
  await waitFor(() => expect(request).toHaveBeenCalledTimes(3))
  const [path, opts] = request.mock.calls[1]
  expect(path).toBe('/api/v1/fleet-entries/invoice/')
  expect(opts?.method).toBe('POST')
  expect(JSON.parse(String(opts?.body)).lines).toEqual([
    { article: '3', quantity: '3.100', unit_price: '4.123' },
    { vehicle: '4', description: 'DEMO-AZIZ-Part', quantity: '1', unit_price: '50' },
  ])
})

it('filters equipment rows and entries without changing the fleet total', async () => {
  request.mockResolvedValueOnce(Response.json({
    ...board, vehicles: [{ key: 'v1', label: 'DEMO-AZIZ-T1', total: '40.000' },
      { key: 'v2', label: 'DEMO-AZIZ-T2', total: '6.325' }],
    ledger: [{ key: 'v2', label: 'DEMO-AZIZ-Expense', amount: '6.325', kind: 'fuel', day: '2026-12-01' }],
  }))
  render(<MemoryRouter><FleetPage /></MemoryRouter>)
  await screen.findByText('DEMO-AZIZ-Expense')
  fill('Équipement', 'v1')
  expect(screen.queryByText('DEMO-AZIZ-Expense')).toBeNull()
  expect(screen.queryByText('6.325')).toBeNull()
  expect(screen.getByText('46.325')).toBeTruthy()
})

it('keeps a rejected withdrawal editable', async () => {
  request.mockResolvedValueOnce(Response.json(board))
    .mockResolvedValueOnce(Response.json({ quantity: ['Stock insuffisant'] }, { status: 400 }))
  render(<MemoryRouter><FleetPage section="/inventory" /></MemoryRouter>)
  fireEvent.click(await screen.findByRole('button', { name: 'Sortie de stock' }))
  fill('Article', '3')
  fill('Quantité', '5')
  fill('Motif / équipement', 'DEMO-AZIZ-M')
  fireEvent.click(screen.getByText('Enregistrer'))
  await screen.findByText(/Stock insuffisant/)
  expect(screen.getByDisplayValue('DEMO-AZIZ-M')).toBeTruthy()
})

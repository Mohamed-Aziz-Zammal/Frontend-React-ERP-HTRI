// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AccountsPage } from './AccountsPage'

const request = vi.fn<typeof fetch>()
const account = {
  id: 9, username: 'DEMO-AZIZ-user', email: 'DEMO-AZIZ-user@example.test', roles: ['planner'],
  editable: true, online: true, active: true, last_login: null, seconds: { today: 65, month: 3700, total: 180001 },
}
const board = {
  month: '2026-12', as_of: '2026-12-26T13:00Z', roles: { planner: 'Planificateur' },
  results: [account, { ...account, id: 10, username: 'DEMO-AZIZ-Admin', editable: false }],
}
beforeEach(() => {
  document.cookie = 'csrftoken=DEMO-AZIZ-token'
  vi.stubGlobal('fetch', request)
  request.mockResolvedValueOnce(Response.json(board))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  request.mockReset()
  document.cookie = 'csrftoken=; Max-Age=0'
})

it('shows elapsed time beyond 24 hours and requests the selected month', async () => {
  render(<AccountsPage />)
  await screen.findByText('Protégé')
  expect(screen.getAllByText('50:00:01')).toHaveLength(2)
  expect(screen.getAllByText('00:01:05')).toHaveLength(2)
  request.mockResolvedValueOnce(Response.json({ ...board, month: '2026-10', results: [] }))
  fireEvent.change(screen.getByLabelText('Mois de connexion'), { target: { value: '2026-10' } })
  await screen.findByText('Aucun compte trouvé.')
  expect(request.mock.calls[1][0]).toBe('/api/v1/accounts/?month=2026-10')
})

it('changes only the selected employee password after matching confirmation', async () => {
  render(<AccountsPage />)
  fireEvent.click(await screen.findByRole('button', { name: 'Mot de passe' }))
  expect(screen.getByText(/session de cette personne/)).toBeTruthy()
  expect(screen.queryByText('Rôles métier')).toBeNull()
  const password = ' DEMO-AZIZ-test '
  const first = screen.getByLabelText<HTMLInputElement>('Nouveau mot de passe')
  const second = screen.getByLabelText<HTMLInputElement>('Confirmer le mot de passe')
  expect(first.type).toBe('password')
  expect(second.autocomplete).toBe('new-password')
  fireEvent.change(first, { target: { value: password } })
  fireEvent.change(second, { target: { value: password.trim() } })
  const submit = screen.getByRole('button', { name: 'Modifier le mot de passe' })
  fireEvent.click(submit)
  expect(screen.getByRole('alert').textContent).toContain('ne correspondent pas')
  expect(request).toHaveBeenCalledOnce()
  request.mockResolvedValueOnce(new Response(null, { status: 204 })).mockResolvedValueOnce(Response.json(board))
  fireEvent.change(second, { target: { value: password } })
  fireEvent.click(submit)
  await screen.findByText('Mot de passe modifié pour DEMO-AZIZ-user.')
  const [url, options] = request.mock.calls[1]
  expect(url).toBe('/api/v1/accounts/9/password/')
  expect(options?.method).toBe('POST')
  expect(JSON.parse(String(options?.body))).toEqual({ password1: password, password2: password })
  expect(screen.queryByLabelText('Nouveau mot de passe')).toBeNull()
})

it('displays server password validation and clears the fields on cancellation', async () => {
  render(<AccountsPage />)
  fireEvent.click(await screen.findByText('Mot de passe'))
  request.mockResolvedValueOnce(Response.json({ non_field_errors: ['Mot de passe trop court.'] }, { status: 400 }))
  for (const label of ['Nouveau mot de passe', 'Confirmer le mot de passe']) {
    fireEvent.change(screen.getByLabelText(label), { target: { value: 'DEMO-AZIZ-test' } })
  }
  fireEvent.click(screen.getByText('Modifier le mot de passe'))
  await screen.findByText('Mot de passe trop court.')
  request.mockResolvedValueOnce(Response.json(board))
  fireEvent.click(screen.getByText('Annuler'))
  fireEvent.click(await screen.findByText('Mot de passe'))
  expect(screen.getByLabelText<HTMLInputElement>('Nouveau mot de passe').value).toBe('')
})

it('confirms suspension before writing and reloads the account', async () => {
  render(<AccountsPage />)
  fireEvent.click(await screen.findByText('Suspendre'))
  expect(request).toHaveBeenCalledOnce()
  request.mockResolvedValueOnce(Response.json({ id: 9, active: false }))
    .mockResolvedValueOnce(Response.json({ ...board, results: [{ ...account, active: false, online: false }] }))
  fireEvent.click(screen.getByText('Confirmer'))
  await screen.findByText('Réactiver')
  expect(request.mock.calls[1][0]).toBe('/api/v1/accounts/9/access/')
  expect(request.mock.calls[1][1]?.body).toBe('{"active":false}')
})

it('creates an employee with only selected business roles', async () => {
  render(<AccountsPage />)
  await screen.findByText('Protégé')
  fireEvent.click(screen.getByText('Nouveau compte'))
  for (const [label, value] of [['Identifiant', account.username], ['Adresse électronique', account.email],
    ['Mot de passe', 'DEMO-AZIZ-example'], ['Confirmer le mot de passe', 'DEMO-AZIZ-example']]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
  }
  fireEvent.click(screen.getByLabelText('Planificateur'))
  request.mockResolvedValueOnce(Response.json({ id: 12 }, { status: 201 })).mockResolvedValueOnce(Response.json(board))
  fireEvent.click(screen.getByText('Créer le compte'))
  await waitFor(() => expect(request).toHaveBeenCalledTimes(3))
  const body = JSON.parse(String(request.mock.calls[1][1]?.body))
  expect(body.roles).toEqual(['planner'])
  expect(body.is_superuser).toBeUndefined()
  expect(request.mock.calls[1][1]?.method).toBe('POST')
})

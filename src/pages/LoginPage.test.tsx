// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../App'
import { ApiError } from '../api/errors'
import { AuthContext } from '../auth/useAuth'
import type { AuthContextValue } from '../auth/auth.types'

afterEach(cleanup)

function mount(state: Partial<AuthContextValue> = {}) {
  const auth = {
    status: 'anonymous', user: null, error: null, pending: null,
    login: vi.fn(), logout: vi.fn(), refresh: vi.fn(), ...state,
  } as AuthContextValue
  render(
    <MemoryRouter initialEntries={['/login']}>
      <AuthContext.Provider value={auth}><App /></AuthContext.Provider>
    </MemoryRouter>,
  )
  return auth
}

it('identifies the workspace and preserves password manager fields', () => {
  mount()
  expect(screen.getByText('ERP Management')).toBeTruthy()
  expect(screen.getByRole('form', { name: 'Connexion' })).toBeTruthy()
  expect(screen.getByLabelText('Adresse e-mail').getAttribute('autocomplete')).toBe('username')
  expect(screen.getByLabelText('Mot de passe').getAttribute('autocomplete')).toBe('current-password')
})

it('requires valid credentials and focuses the invalid field', () => {
  const auth = mount()
  const submit = screen.getByText('Se connecter')
  fireEvent.click(submit)
  const email = screen.getByLabelText('Adresse e-mail')
  expect(document.activeElement).toBe(email)
  fireEvent.input(email, { target: { value: 'DEMO-AZIZ-agent@example.test' } })
  fireEvent.click(submit)
  expect(document.activeElement).toBe(screen.getByLabelText('Mot de passe'))
  expect(screen.getByRole('alert').textContent).toContain('mot de passe')
  expect(auth.login).not.toHaveBeenCalled()
})

it('shows the password on demand and hides it on submission', () => {
  const auth = mount()
  const password = screen.getByLabelText<HTMLInputElement>('Mot de passe')
  const credentials = { email: 'DEMO-AZIZ-agent@example.test', password: ' DEMO-AZIZ-test ' }
  fireEvent.input(screen.getByLabelText('Adresse e-mail'), { target: { value: credentials.email } })
  fireEvent.input(password, { target: { value: credentials.password } })
  fireEvent.click(screen.getByLabelText('Afficher le mot de passe'))
  expect(password.type).toBe('text')
  expect(screen.getByLabelText('Masquer le mot de passe').getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByText('Se connecter'))
  expect(auth.login).toHaveBeenCalledExactlyOnceWith(credentials)
  expect(password.type).toBe('password')
})

it('disables repeated submission during login', () => {
  const auth = mount({ pending: 'login' })
  expect(screen.getByText<HTMLButtonElement>('Connexion…').disabled).toBe(true)
  fireEvent.submit(screen.getByRole('form'))
  expect(auth.login).not.toHaveBeenCalled()
})

it('displays server validation errors and clears them on edit', () => {
  mount({ error: new ApiError(400, 'validation_error', 'Erreur', { email: ['Adresse invalide'] }) })
  expect(screen.getByRole('alert').textContent).toBe('Adresse invalide')
  fireEvent.input(screen.getByLabelText('Adresse e-mail'), { target: { value: 'a' } })
  expect(screen.queryByRole('alert')).toBeNull()
})

it('displays the delay supplied by Django', () => {
  mount({ error: new ApiError(429, 'throttled', 'Trop de tentatives.', {}, 60) })
  expect(screen.getByRole('alert').textContent).toContain('60 secondes')
})

it('offers a session retry after a network failure', () => {
  const auth = mount({ status: 'unavailable' })
  fireEvent.click(screen.getByText('Réessayer'))
  expect(auth.refresh).toHaveBeenCalledOnce()
  expect(screen.queryByRole('form')).toBeNull()
})

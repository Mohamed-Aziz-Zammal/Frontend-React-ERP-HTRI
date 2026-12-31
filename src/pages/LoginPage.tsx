import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import type { ApiError } from '../api/errors'

function errorMessage(error: ApiError) {
  if (error.code === 'validation_error') {
    const messages = [error.fields.email, error.fields.password].flat()
    return messages.find(message => typeof message === 'string') || error.message
  }
  if (error.status === 429 && error.retryAfter) {
    return 'Trop de tentatives. Réessayez dans ' + error.retryAfter + ' secondes.'
  }
  return error.message
}

export function LoginPage() {
  const { login, pending, error } = useAuth()
  const [visible, setVisible] = useState(false)
  const [invalid, setInvalid] = useState<'email' | 'password' | null>(null)
  const [dismissed, setDismissed] = useState(false)
  const busy = pending !== null

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    const form = event.currentTarget
    const email = form.querySelector<HTMLInputElement>('#email')!
    const password = form.querySelector<HTMLInputElement>('#password')!
    if (!email.validity.valid || !password.value) {
      const field = !email.validity.valid ? email : password
      setInvalid(field === email ? 'email' : 'password')
      field.focus()
      return
    }
    setInvalid(null)
    setDismissed(false)
    setVisible(false)
    void login({ email: email.value, password: password.value })
  }

  const message = invalid === 'email' ? 'Saisissez une adresse e-mail valide.'
    : invalid === 'password' ? 'Saisissez votre mot de passe.'
    : error && !dismissed ? errorMessage(error) : null

  return (
    <form onSubmit={submit} noValidate aria-busy={busy} aria-labelledby="login-title"
      onInput={() => { setInvalid(null); setDismissed(true) }}>
      <h1 id="login-title">Connexion</h1>
      <p className="subtitle">Accédez à votre espace de travail.</p>
      <label htmlFor="email">Adresse e-mail</label>
      <div className="input-row">
        <Mail aria-hidden />
        <input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none"
          placeholder="nom@entreprise.tn" required readOnly={busy} spellCheck={false}
          aria-invalid={invalid === 'email'} aria-describedby={message ? 'login-error' : undefined} />
      </div>
      <label htmlFor="password">Mot de passe</label>
      <div className="input-row">
        <LockKeyhole aria-hidden />
        <input id="password" name="password" type={visible ? 'text' : 'password'}
          autoComplete="current-password" placeholder="••••••••" required readOnly={busy}
          aria-invalid={invalid === 'password'} aria-describedby={message ? 'login-error' : undefined} />
        <button type="button" className="reveal" disabled={busy} aria-controls="password" aria-pressed={visible}
          aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          onClick={() => setVisible(value => !value)}>
          {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        </button>
      </div>
      {message && <p role="alert" id="login-error" className="error">{message}</p>}
      <button className="primary" type="submit" disabled={busy}>
        {busy ? <>Connexion… <LoaderCircle aria-hidden className="motion-safe:animate-spin" /></>
          : <>Se connecter <ArrowRight aria-hidden /></>}
      </button>
    </form>
  )
}

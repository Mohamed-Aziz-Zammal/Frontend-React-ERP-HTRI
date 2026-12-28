import { LoaderCircle, LogOut, RefreshCw } from 'lucide-react'
import { useAuth } from './auth/useAuth'
import { LoginPage } from './pages/LoginPage'
import './App.css'

const year = new Intl.DateTimeFormat('fr-FR', { year: 'numeric', timeZone: 'Africa/Tunis' }).format()

function SessionPanel() {
  const auth = useAuth()
  if (auth.status === 'checking') {
    return (
      <p role="status" className="flex items-center gap-3">
        <LoaderCircle aria-hidden className="motion-safe:animate-spin" />
        Vérification de la session…
      </p>
    )
  }
  if (auth.status === 'unavailable') {
    return (
      <div>
        <h1>Connexion indisponible</h1>
        <p role="alert" className="mt-4">Impossible de vérifier votre session. Vérifiez votre connexion.</p>
        <button className="primary mt-8" disabled={!!auth.pending} onClick={auth.refresh}>
          <RefreshCw aria-hidden /> Réessayer
        </button>
      </div>
    )
  }
  if (auth.status === 'authenticated') {
    return (
      <div>
        <h1>Bienvenue</h1>
        <p className="mt-3 wrap-anywhere">{auth.user.full_name.trim() || auth.user.username}</p>
        {auth.error && <p role="alert" className="error">{auth.error.message}</p>}
        <button className="primary mt-8" disabled={!!auth.pending} onClick={auth.logout}>
          <LogOut aria-hidden /> {auth.pending ? 'Déconnexion…' : 'Se déconnecter'}
        </button>
      </div>
    )
  }
  return <LoginPage />
}

export default function App() {
  return (
    <main className="auth-layout">
      <header className="brand-panel">
        <div className="wordmark flex items-center">
          <img src="/htri.svg" alt="" />
          <strong>HTRI</strong> ERP
        </div>
        <p>Transport &amp;<br />logistique</p>
      </header>
      <section className="auth-panel">
        <div className="auth-content"><SessionPanel /></div>
        <footer>© {year} HTRI</footer>
      </section>
    </main>
  )
}

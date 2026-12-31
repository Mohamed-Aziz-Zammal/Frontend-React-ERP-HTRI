import { LoaderCircle, RefreshCw } from 'lucide-react'
import { useAuth } from './auth/useAuth'
import { AppRouter } from './app/router'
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
  return <AppRouter />
}

export default function App() {
  const { status } = useAuth()
  if (status === 'authenticated') return <AppRouter />
  return (
    <main className="erp auth-layout">
      <svg className="auth-routes" aria-hidden="true" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <path d="M-20 655 Q92 646 183 505 T400 388 L990 430 Q1120 450 1234 280 T1480 180" />
        <circle cx="183" cy="505" r="6" />
        <circle cx="1234" cy="280" r="6" />
      </svg>
      <section className="erp-panel auth-panel">
        <header className="erp-brand">
          <span><img src="/htri.svg" alt="" /></span>
          <div><strong>HTRI</strong><small>ERP Management</small></div>
        </header>
        <SessionPanel />
      </section>
      <footer>© {year} HTRI · Transport et logistique</footer>
    </main>
  )
}

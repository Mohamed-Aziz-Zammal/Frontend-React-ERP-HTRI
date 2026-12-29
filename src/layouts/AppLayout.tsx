import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronDown, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { navigation, profile } from './navigation'
import { Sidebar } from './Sidebar'
import './workspace.css'

const preference = 'htri.sidebar.compact'
const month = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'Africa/Tunis' })

export function AppLayout() {
  const { user, error, logout, pending } = useAuth()
  const { pathname } = useLocation()
  const drawer = useRef<HTMLDialogElement>(null)
  const [compact, setCompact] = useState(() => {
    try { return localStorage.getItem(preference) === '1' } catch { return false }
  })

  useEffect(() => {
    const desktop = window.matchMedia?.('(min-width: 881px)')
    const close = () => { if (desktop?.matches) drawer.current?.close() }
    desktop?.addEventListener('change', close)
    return () => desktop?.removeEventListener('change', close)
  }, [])

  if (!user) return null
  const { name, initials, role } = profile(user)
  const path = pathname.toLowerCase().replace(/\/+$/, '')
  const title = path === '/dashboard' ? 'Tableau de bord' : path === '/no-access' ? 'Mon compte'
    : navigation(user).links.find(item => item.path === path)?.title ?? 'Accès refusé'

  function toggle() {
    setCompact(!compact)
    try { localStorage.setItem(preference, compact ? '0' : '1') } catch { /* Storage is optional. */ }
  }

  return (
    <div className={compact ? 'erp compact' : 'erp'}>
      <Sidebar user={user} compact={compact} />
      <dialog ref={drawer} aria-label="Menu" onClick={event => {
        if (event.target === event.currentTarget) drawer.current?.close()
      }}>
        <Sidebar user={user} compact={false} close={() => drawer.current?.close()} />
      </dialog>
      <div className="erp-body">
        <header className="erp-bar">
          <button className="erp-icon desktop-toggle" onClick={toggle} aria-expanded={!compact}
            aria-label={compact ? 'Développer le menu' : 'Réduire le menu'}>
            {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>
          <button className="erp-icon mobile-toggle" aria-label="Ouvrir le menu" onClick={() => drawer.current?.showModal()}>
            <Menu />
          </button>
          <div className="erp-crumb"><span>Espace de travail　/　</span><b>{title}</b></div>
          <span className="erp-month"><CalendarDays />{month.format()}</span>
          <button className="erp-profile" popoverTarget="account-panel" aria-label="Mon profil">
            <span className="erp-avatar">{initials}</span><ChevronDown />
          </button>
          <div id="account-panel" popover="auto" className="erp-panel">
            <b>{name}</b><p>{role}</p>
            <button className="erp-btn" onClick={logout} disabled={!!pending}>Se déconnecter</button>
          </div>
        </header>
        <main className="erp-main">
          {error && <p role="alert" className="error">{error.message}</p>}
          <Outlet />
        </main>
      </div>
    </div>
  )
}

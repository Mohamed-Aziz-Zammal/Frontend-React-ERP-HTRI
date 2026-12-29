import { useState } from 'react'
import { ChevronDown, LayoutDashboard, LogOut, X } from 'lucide-react'
import { NavLink } from 'react-router'
import { isDataEntryOnly } from '../auth/permissions'
import { useAuth } from '../auth/useAuth'
import type { CurrentUser } from '../auth/auth.types'
import { navigation, profile } from './navigation'

export function Sidebar({ user, compact, close }: {
  user: CurrentUser; compact: boolean; close?: () => void
}) {
  const { logout, pending } = useAuth()
  const { groups } = navigation(user)
  const { name, initials, role } = profile(user)
  const [folded, setFolded] = useState<string[]>([])
  const label = pending === 'logout' ? 'Déconnexion…' : 'Se déconnecter'
  return (
    <aside className="erp-sidebar" aria-label="Espace de travail">
      <div className="erp-brand">
        <span><img src="/htri.svg" alt="HTRI" /></span>
        <div className="wide"><strong>HTRI</strong><small>ERP Management</small></div>
        {close && <button className="erp-icon" aria-label="Fermer le menu" onClick={close}><X /></button>}
      </div>
      <nav aria-label="Navigation principale">
        {groups.length > 0 && <>
          <p className="erp-overline wide">Espace de travail</p>
          <NavLink to="/dashboard" onClick={close} aria-label="Tableau de bord" title="Tableau de bord">
            <LayoutDashboard /><span className="wide">Tableau de bord</span>
          </NavLink>
        </>}
        {groups.map(group => {
          const open = compact || !folded.includes(group.title)
          return (
            <div className="erp-group" key={group.title}>
              <button className="erp-overline wide" aria-expanded={open} onClick={() =>
                setFolded(current => open ? [...current, group.title] : current.filter(key => key !== group.title))
              }>{group.title}<ChevronDown /></button>
              {open && group.links.map(({ path, title, icon: Icon }) => (
                <NavLink key={path} end to={path} onClick={close} title={title} aria-label={title}>
                  <Icon /><span className="wide">{title}</span>{isDataEntryOnly(user) && path !== '/customers' && <small className="wide ml-auto">À venir</small>}
                </NavLink>
              ))}
            </div>
          )
        })}
      </nav>
      <div className="erp-account">
        <span className="erp-avatar wide">{initials}</span>
        <div className="wide"><b>{name}</b><small title={role}>{role}</small></div>
        <button className="erp-icon" title={label} aria-label={label} disabled={!!pending} onClick={logout}>
          <LogOut />
        </button>
      </div>
    </aside>
  )
}

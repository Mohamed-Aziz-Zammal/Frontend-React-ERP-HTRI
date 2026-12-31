import { useEffect, useState } from 'react'
import { ArrowRight, ChevronRight, Plus, Printer, RefreshCw } from 'lucide-react'
import { Link } from 'react-router'
import type { CurrentUser } from '../../auth/auth.types'
import { useAuth } from '../../auth/useAuth'
import { navigation, profile } from '../../layouts/navigation'
import { dashboardMetrics, loadPage, previewKind, previewRows, previews, type Page } from './data'

import { DataEntryDashboard } from './DataEntryDashboard'
import { CoordinationPage } from '../../modules/coordination/CoordinationPage'
import { DispatchPage } from '../../modules/dispatch/DispatchPage'
import { PlannerDashboard } from '../../modules/planning/PlannerDashboard'
import { MonitoringPage } from '../../modules/monitoring/MonitoringPage'
import { FleetPage } from '../../modules/fleet/FleetPage'
import { isDataEntryOnly } from '../../auth/permissions'

const colors = ['#2e69df', '#ff9c46', '#8b73d9', '#20ae84', '#90a1bb', '#53b9d9']
const today = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Tunis',
})

function Distribution({ rows }: { rows: string[][] }) {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const key = row[row.length - 1]
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1])
  if (groups.length > colors.length) {
    const other = groups.splice(colors.length - 1)
    groups.push(['Autres', other.reduce((total, [, count]) => total + count, 0)])
  }
  const segments = groups.map(([, count], index) => {
    const start = groups.slice(0, index).reduce((sum, [, size]) => sum + size, 0)
    return colors[index] + ' ' + start * 100 / rows.length + '% ' + (start + count) * 100 / rows.length + '%'
  })

  return (
    <div className="erp-chart">
      <div aria-hidden className="erp-ring" style={{ background: 'conic-gradient(' + segments.join(',') + ')' }}>
        <div><strong>{rows.length}</strong><small>au total</small></div>
      </div>
      <ul>{groups.map(([label, count], index) => (
        <li key={index}><i style={{ background: colors[index] }} /><span>{label}</span><b>{count}</b></li>
      ))}</ul>
    </div>
  )
}

function Overview({ user }: { user: CurrentUser }) {
  const [pages, setPages] = useState<Record<string, Page | null>>({})
  const [version, setVersion] = useState(0)
  const metrics = dashboardMetrics(user)
  const kind = previewKind(user)
  const preview = previews[kind]
  const page = pages[kind]
  const rows = page ? previewRows(kind, page) : []
  const { links } = navigation(user)
  const create = links.find(link => link.path === '/operations/new')
  const shortcuts = links.filter(link => link !== create).slice(0, 4)
  const { name } = profile(user)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    // Defer until after StrictMode's initial cleanup. Never fetch an unauthorized resource.
    queueMicrotask(() => {
      if (signal.aborted) return
      for (const { endpoint } of dashboardMetrics(user)) {
        loadPage(endpoint, signal).then(data => {
          if (!signal.aborted) setPages(current => ({ ...current, [endpoint]: data }))
        }).catch(() => {
          if (signal.aborted) return
          setPages(current => ({ ...current, [endpoint]: null }))
        })
      }
    })
    return () => controller.abort()
  }, [user, version])

  const empty = page === undefined ? 'Chargement…' : page === null ? 'Données indisponibles.' : 'Aucune donnée à afficher.'
  const failed = Object.values(pages).includes(null)
  const date = today.format()

  return (
    <>
      <div className="erp-heading">
        <div>
          <div className="erp-overline">Vue générale</div>
          <h1>Tableau de bord</h1>
          <p>Retrouvez vos indicateurs et vos outils de travail.</p>
        </div>
        <div className="erp-buttons">
          <button className="erp-btn" onClick={() => window.print()}><Printer /> Imprimer</button>
          {create && <Link className="erp-btn blue" to={create.path}><Plus /> {create.title}</Link>}
        </div>
      </div>
      <div className="erp-welcome">
        <div><b>Bonjour, {name} 👋</b><p>Voici un aperçu de votre activité.</p></div>
        <span>{date}</span>
      </div>
      {failed && <div className="erp-failure" role="alert">
        Certaines données sont indisponibles.
        <button className="erp-btn" onClick={() => { setPages({}); setVersion(v => v + 1) }}>
          <RefreshCw /> Réessayer
        </button>
      </div>}
      <div className="erp-metrics">
        {metrics.map(({ endpoint, label, icon: Icon, path }) => (
          <Link key={endpoint} className="erp-panel erp-stat" to={path}>
            <div>{label}<span className="erp-tile"><Icon /></span></div>
            <strong>{pages[endpoint]?.count.toLocaleString('fr-FR') ?? '—'}</strong>
            <small>{pages[endpoint] === null ? 'Indisponible' : pages[endpoint] ? 'Total enregistré' : 'Chargement…'}</small>
          </Link>
        ))}
      </div>
      <div className="erp-columns">
        <section className="erp-panel">
          <h2>{preview.group}</h2>
          <p>{page && page.count > rows.length ? 'Première page · ' + rows.length + ' sur ' + page.count : 'Vue globale'}</p>
          {rows.length ? <Distribution rows={rows} /> : <p className="erp-empty">{empty}</p>}
        </section>
        <section className="erp-panel">
          <h2>Actions rapides</h2><p>Accès direct à vos modules</p>
          {shortcuts.map(({ title, path, description, icon: Icon }) => (
            <Link className="erp-action" to={path} key={path}>
              <span className="erp-tile"><Icon /></span>
              <div><b>{title}</b><small>{description}</small></div><ChevronRight />
            </Link>
          ))}
        </section>
      </div>
      <section className="erp-panel erp-preview">
        <div>
          <div><h2>{preview.title}</h2><p>{preview.note}</p></div>
          <Link to={metrics.find(item => item.endpoint === kind)!.path}>Voir le module <ArrowRight /></Link>
        </div>
        {!rows.length ? <p className="erp-empty">{empty}</p> :
          <div className="erp-table" tabIndex={0} role="region" aria-label={preview.title}>
            <table>
              <thead><tr>{preview.columns.map(label => <th key={label}>{label}</th>)}</tr></thead>
              <tbody>{rows.slice(0, 5).map((row, i) => (
                <tr key={i}>{row.map((value, col) => (
                  <td key={col} data-label={preview.columns[col]}>{col === row.length - 1
                    ? <span className="erp-tag" data-status={value}>{value}</span> : value}</td>
                ))}</tr>
              ))}</tbody>
            </table>
          </div>}
      </section>
    </>
  )
}

export function Dashboard() {
  const { user } = useAuth()
  if (!user) return null
  if (!user.is_superuser && user.roles.length === 1 && user.roles[0] === 'fleet_manager') {
    return <FleetPage key={user.id} />
  }
  if (!user.is_superuser && user.roles.includes('director')) return <MonitoringPage key={user.id} commercial />
  if (isDataEntryOnly(user)) return <DataEntryDashboard key={user.id} user={user} />
  if (!user.is_superuser && user.roles.length === 1 && user.roles[0] === 'planner') {
    return <PlannerDashboard key={user.id} />
  }
  if (!user.is_superuser && user.roles.length === 1 && user.roles[0] === 'dispatcher') {
    return <DispatchPage key={user.id} />
  }
  if (!user.is_superuser && user.roles.length === 1 && user.roles[0] === 'coordinator') {
    return <CoordinationPage key={user.id} />
  }
  return <Overview key={[user.id, user.is_superuser, ...user.roles].join(':')} user={user} />
}

import { useEffect, useState } from 'react'
import { ArrowDownRight, Check, Container, FilePenLine, FolderOpen, Printer, RefreshCw, Ship, Users } from 'lucide-react'
import { Link } from 'react-router'
import { ApiError } from '../../api/errors'
import type { CurrentUser } from '../../auth/auth.types'
import { profile } from '../../layouts/navigation'
import { format, loadPage, type Page } from './data'
import { DossierEntryForm } from '../../modules/logistics/dossier-entry/DossierEntryForm'
import './data-entry.css'

const cards = [
  { key: 'customers', label: 'Clients', icon: Users, title: 'Clients', order: 'Par nom',
    columns: ['Code', 'Client', 'Téléphone', 'Adresse électronique', 'Adresse', 'Créé le'],
    fields: ['code', 'name', 'phone', 'email', 'address', 'created_at'] },
  { key: 'dossiers', label: 'Dossiers', icon: FolderOpen, title: 'Derniers dossiers', order: 'Du plus récent au plus ancien',
    columns: ['Dossier', 'Client', 'Flux', 'Total (TND)', 'Créé le'],
    fields: ['dossier_reference', 'customer_name', 'flow', 'total_price', 'created_at'] },
  { key: 'bookings', label: 'Bookings', icon: Ship, title: 'Derniers bookings', order: 'Du plus récent au plus ancien',
    columns: ['Booking', 'Dossier', 'Client', 'Créé le'],
    fields: ['booking_reference', 'dossier_reference', 'customer_name', 'created_at'] },
  { key: 'containers', label: 'Conteneurs', icon: Container, title: 'Conteneurs', order: 'Par numéro',
    columns: ['N° conteneur', 'Type', 'Créé le'], fields: ['container_number', 'container_type', 'created_at'] },
] as const
type Card = typeof cards[number]
const resources = [...cards.map(card => card.key), 'booking-containers']
type Result = Page | string | undefined
const today = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeZone: 'Africa/Tunis' })

function usePages() {
  const [pages, setPages] = useState<Record<string, Result>>({})
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    function update(key: string, result: Result) {
      if (!signal.aborted) setPages(previous => ({ ...previous, [key]: result }))
    }
    queueMicrotask(() => {
      if (signal.aborted) return
      for (const key of resources) {
        loadPage(key, signal).then(page => update(key, page)).catch(error => {
          const status = error instanceof ApiError ? error.status : 0
          update(key, status === 403 ? 'Accès refusé.' : status === 404 ? 'Ressource introuvable.'
            : status === 400 ? 'Requête invalide.' : 'Impossible de charger les données.')
        })
      }
    })
    return () => controller.abort()
  }, [version])
  return { pages, refresh() { setPages({}); setVersion(value => value + 1) } }
}

function Sample({ result, limit, order, children }: {
  result: Result; limit: number; order: string; children: (rows: Page['results']) => React.ReactNode
}) {
  if (typeof result !== 'object' || !result.results.length) {
    return <p className="erp-empty">{typeof result === 'string' ? result :
      result ? 'Aucune donnée à afficher.' : 'Chargement…'}</p>
  }
  const rows = result.results.slice(0, limit)
  return <><p>{rows.length} sur {result.count.toLocaleString('fr-FR')} · {order}</p>{children(rows)}</>
}

export function DataEntryDashboard({ user }: { user: CurrentUser }) {
  const [active, setActive] = useState<Card>(cards[2])
  const [draft, setDraft] = useState(false)
  const [started, setStarted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formKey, setFormKey] = useState(0)
  const { pages, refresh } = usePages()
  const failures = resources.filter(key => typeof pages[key] === 'string')
  return <div className="entry">
    <div className="erp-heading">
      <div><div className="erp-overline">Agent de saisie</div><h1>Tableau de bord</h1></div>
      <div className="erp-buttons">
        {!draft && <button className="erp-btn" onClick={() => window.print()}><Printer />Imprimer</button>}
        <button className="erp-btn" onClick={refresh}><RefreshCw />Actualiser</button>
        <button className="erp-btn blue" aria-expanded={draft} aria-controls="draft" disabled={saving} onClick={() => { setStarted(true); setDraft(!draft) }}>
          <FilePenLine />{draft ? 'Masquer la fiche' : 'Préparer un dossier'}
        </button>
      </div>
    </div>
    <div id="draft" hidden={!draft}>
      {started && <DossierEntryForm key={formKey} onSaved={refresh} onBusy={setSaving}
        onCancel={() => { setStarted(false); setDraft(false) }}
        onRestart={() => setFormKey(key => key + 1)} />}
    </div>
    <div className="erp-welcome">
      <svg className="entry-port" aria-hidden="true" viewBox="0 0 330 120" fill="none" stroke="currentColor">
        <path d="M0 110H330M35 110V85H68V55H95V85H128V110M68 85H95M142 110V20H165V110M85 35H289V43H85ZM85 35L142 13H165L289 35M150 13V3M154 13V3M142 43L165 73H142L165 43M239 43V62L218 72H260L245 62V43M198 72H280V96H198Z" />
        {Array.from({ length: 12 }, (_, i) => <path key={i} d={'M' + (205 + i * 6) + ' 75v18'} />)}
      </svg>
      <div><b>Bonjour, {profile(user).name}</b><p>{today.format()}</p></div>
      <span>Saisie des dossiers</span>
    </div>
    {failures.length > 0 && <div className="erp-failure" role="alert">
      <div>{failures.map(key => <p key={key}>{cards.find(card => card.key === key)?.label ?? 'Affectations'} · {String(pages[key])}</p>)}</div>
      <button className="erp-btn" onClick={refresh}>Réessayer</button>
    </div>}
    <div className="erp-metrics">
      {cards.map(card => {
        const page = pages[card.key]
        const selected = active.key === card.key
        return <button key={card.key} className="erp-panel erp-stat" aria-pressed={selected}
          aria-controls="entry-preview" onClick={() => setActive(card)}>
          <div>{card.label}<span className="erp-tile"><card.icon /></span></div>
          <strong>{typeof page === 'object' ? page.count.toLocaleString('fr-FR') : '—'}</strong>
          <small>{!page ? 'Chargement…' : typeof page === 'string' ? 'Indisponible' :
            selected ? <>Aperçu affiché <Check /></> : <>Voir l’aperçu <ArrowDownRight /></>}</small>
        </button>
      })}
    </div>
    <div className="entry-grid">
      <section className="erp-panel" id="entry-preview" aria-live="polite">
        <div className="entry-preview-heading">
          <h2>{active.title}</h2>
          {active.key === 'customers' && <Link to="/customers">Voir tous les clients</Link>}
          {active.key === 'dossiers' && <Link to="/logistics?tab=dossiers">Voir tous les dossiers</Link>}
          {active.key === 'bookings' && <Link to="/logistics?tab=bookings">Voir tous les bookings</Link>}
          {active.key === 'containers' && <Link to="/logistics?tab=containers">Voir tous les conteneurs</Link>}
        </div>
        <Sample result={pages[active.key]} limit={5} order={active.order}>{rows =>
          <div className="erp-table" tabIndex={0} role="region" aria-label={active.title}>
            <table><thead><tr>{active.columns.map(label => <th key={label}>{label}</th>)}</tr></thead>
              <tbody>{rows.map((row, index) => <tr key={index}>{active.fields.map((field, col) =>
                <td key={field} data-label={active.columns[col]}>{format(
                  field === 'flow' || field === 'total_price' ? (row.transport as Record<string, unknown> | undefined)?.[field] : row[field],
                  field === 'created_at')}</td>
              )}</tr>)}</tbody>
            </table>
          </div>}
        </Sample>
      </section>
      <section className="erp-panel"><h2>Dernières affectations</h2>
        <Sample result={pages['booking-containers']} limit={4} order="Du plus récent au plus ancien">{rows =>
          rows.map((row, index) => <div key={index} className="erp-action">
            <Container /><div><b>{format(row.container_number)} · {format(row.container_type)}</b>
              <small>Booking {format(row.booking_reference)} · {format(row.assigned_at, true)}</small>
            </div><span className="erp-tag">Scellé {format(row.seal_number)}</span>
          </div>)}
        </Sample>
      </section>
    </div>
  </div>
}

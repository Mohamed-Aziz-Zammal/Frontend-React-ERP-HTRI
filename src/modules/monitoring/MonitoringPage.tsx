import { useState } from 'react'
import { ArrowLeft, CheckCircle, ChevronRight, Clock, FolderOpen, RefreshCw, Search, Truck } from 'lucide-react'
import { format } from '../../features/dashboard/data'
import { Bonuses } from '../dispatch/Bonuses'
import { StageBadge } from '../planning/StageBadge'
import { pageSize, useSearchTerm } from '../logistics/logistics.api'
import { Pager } from '../logistics/Pager'
import { useMonitoring, type Board, type Container, type Detail, type Filter, type Row } from './monitoring'
import './monitoring.css'

const states = { waiting: 'Non démarré', running: 'En cours', finished: 'Terminé' }
const filters = {
  dossiers: 'Tous les dossiers', open: 'Non terminés', waiting: 'Non démarrés', running: 'En cours',
  finished: 'Terminés', park: 'Avec conteneurs au parc', late: 'Échéance dépassée',
}
const cards = [
  ['dossiers', FolderOpen], ['waiting', Clock], ['running', Truck], ['finished', CheckCircle],
] as const

function Progress({ row }: { row: Row }) {
  return <div className="monitor-progress">
    <span><b>{row.completed} / {row.total}</b> {row.percent.replace('.', ',')} %</span>
    <progress value={row.percent} max="100" aria-label={'Avancement ' + row.reference} />
  </div>
}

function Status({ row }: { row: Row }) {
  return <div>
    <span className={'monitor-tag ' + row.state}>{states[row.state]}</span>
    {row.late && <small className="monitor-alert">Échéance dépassée</small>}
  </div>
}

export function Dossiers({ rows, open }: { rows: Row[]; open: (id: number) => void }) {
  return <div className="erp-table"><table>
    <thead><tr><th>Dossier / Booking</th><th>Client</th><th>Navire / Arrivée</th>
      <th>Terminés / Total</th><th>Restants</th><th>Statut</th><th>Détails</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.id}>
      <td data-label="Dossier / Booking"><b>{row.reference}</b><small>{row.flow} · {row.booking || '—'}</small></td>
      <td data-label="Client">{row.customer}<small>{row.location}</small></td>
      <td data-label="Navire / Arrivée">{format(row.vessel_at, true)}<small>{row.vessel || row.flow}</small></td>
      <td data-label="Terminés / Total"><Progress row={row} /></td>
      <td data-label="Restants"><b>{row.remaining}</b>{row.parked > 0 && <small>🅿️ {row.parked} au parc</small>}
        {row.unregistered > 0 && <small>{row.unregistered} sans numéro</small>}</td>
      <td data-label="Statut"><Status row={row} /></td>
      <td data-label="Détails"><button className="erp-btn" aria-label={'Ouvrir ' + row.reference}
        onClick={() => open(row.id)}>Voir</button></td>
    </tr>)}</tbody>
  </table></div>
}

export function ContainerCard({ item, parkDatesVisible = false }: { item: Container; parkDatesVisible?: boolean }) {
  const current = item.trips.at(-1)
  return <details className="monitor-container">
    <summary>
      <span><b>{item.number}</b><small>{item.type || 'Type non renseigné'}</small></span>
      <span><StageBadge stage={item.stage} label={item.label} />
        <small>{item.route ? (item.route === 'PARK' ? 'Via parc HTRI' : 'Direct') + ' · Priorité ' + item.priority : 'Trajet à définir'}</small>
      </span>
      <span>{current?.bt || 'Sans BT'}<small>{item.stage === 'PARKED' && !item.exit_at ? 'Sortie à programmer' : current?.ended ? 'Voyage terminé' :
        current?.driver || 'Sans chauffeur'}</small></span>
      <ChevronRight size={17} aria-hidden />
    </summary>
    <div className="monitor-history">
      {item.load && <p>Voyage n° {item.load}</p>}
      {item.appointment && <p>Rendez-vous client · {format(item.appointment, true)}</p>}
      {item.approved_at && <p>Validation · {format(item.approved_at, true)}</p>}
      {item.sent_at && <p>Envoi à l’exploitation · {format(item.sent_at, true)}</p>}
      {!parkDatesVisible && item.parked_at && <p>Entrée au parc · {format(item.parked_at, true)}</p>}
      {!parkDatesVisible && item.exit_at && <p>Sortie prévue · {format(item.exit_at, true)}</p>}
      {item.trips.map(trip => <div className="monitor-leg" key={trip.bt}>
        <b>{trip.bt} · {trip.status}</b>
        <p>{[trip.driver, trip.truck, trip.trailer].filter(Boolean).join(' · ') || 'Ressources non affectées'}</p>
        <p>Début prévu · {format(trip.start, true)}
          {trip.started && ' · Départ réel ' + format(trip.started, true)}
          {trip.ended && ' · Fin ' + format(trip.ended, true)}</p>
      </div>)}
      {!!item.events.length && <ol>{item.events.map(event => <li key={event.id}>
        <span>{format(event.at, true)}</span> <b>{event.description}</b>
        <small>{event.bt} · {event.user || '—'}</small>
      </li>)}</ol>}
    </div>
  </details>
}

export function DossierDetail({ row, commercial }: { row: Detail; commercial: boolean }) {
  const [stage, filter] = useState('')
  const selected = stage && row.distribution[stage] ? stage : ''
  return <>
    <section className="erp-panel">
      <div className="monitor-line">
        <div><div className="erp-overline">{row.flow} · {row.reference}</div>
          <h2>{row.customer} · Booking {row.booking || '—'}</h2></div>
        <Status row={row} />
      </div>
      <div className="monitor-meta">
        <div><small>{row.flow === 'IMPORT' ? 'Livraison' : 'Empotage'}</small>{row.location}</div>
        <div><small>{row.vessel || 'Arrivée au port'}</small>{format(row.vessel_at, true)}</div>
        {row.shipping_line && <div><small>Compagnie maritime</small>{row.shipping_line}</div>}
        {row.flow === 'IMPORT' && <div><small>Retour du vide</small>{row.empty_return_location || '—'}</div>}
        {commercial && row.phone && <div><small>Téléphone</small>{row.phone}</div>}
        {commercial && row.total_price && <div><small>Prix total du dossier</small>{row.total_price} TND</div>}
      </div>
      {commercial && row.customer_instructions && <p className="direction-note"><b>Consignes du client · </b>{row.customer_instructions}</p>}
      <div className="monitor-line">
        <Progress row={row} />
        <span>{row.flow === 'EXPORT' ? 'Livrés au port' : 'Vides restitués'} <b>{row.completed}</b></span>
        <span>Au parc <b>{row.parked}</b></span><span>Restants <b>{row.remaining}</b></span>
      </div>
    </section>
    <section className="erp-panel">
      <h2>Suivi des conteneurs</h2>
      {row.unregistered > 0 && <p className="monitor-pending">Numéros à renseigner : {row.unregistered}. Ces conteneurs sont inclus dans le reste à terminer.</p>}
      {row.containers.length > 0 && <div className="monitor-switch">
        <button aria-pressed={!selected} onClick={() => filter('')}>Tous ({row.containers.length})</button>
        {Object.entries(row.distribution).map(([label, count]) =>
          <button key={label} aria-pressed={selected === label} onClick={() => filter(label)}>{label} ({count})</button>)}
      </div>}
      {row.containers.filter(item => !selected || selected === item.label).map(item =>
        <ContainerCard key={item.id} item={item} />)}
    </section>
  </>
}

export function MonitoringPage({ commercial }: { commercial: boolean }) {
  const [flow, setFlow] = useState('')
  const [filter, choose] = useState<Filter>('dossiers')
  const [text, search] = useState('')
  const [page, go] = useState(1)
  const [selected, select] = useState<number>()
  const [version, refresh] = useState(0)
  const [bonuses, showBonuses] = useState(false)
  const query = useSearchTerm(text)
  const params = new URLSearchParams({ page: String(page) })
  if (flow) params.set('flow', flow)
  if (filter !== 'dossiers') params.set('state', filter)
  if (query) params.set('search', query)
  const board = useMonitoring<Board>(!bonuses && !selected && query !== null ? 'dossier-monitoring/?' + params : '', version)
  const detail = useMonitoring<Detail>(selected ? 'dossier-monitoring/' + selected + '/' : '', version)
  const data = board.data
  const counts = data?.summary
  const error = board.error || detail.error
  function changeFilter(value: Filter) { choose(value); go(1) }

  return <div className="monitor">
    <div className="erp-heading">
      <div><div className="erp-overline">{commercial ? 'Direction' : 'Planification'} · Import et export</div>
        <h1>Suivi des dossiers</h1>
        {!bonuses && <p>Lecture seule · Actualisation chaque minute{data && ' · ' + format(data.as_of, true)}</p>}
      </div>
      <div className="erp-buttons">
        {(selected || bonuses) && <button className="erp-btn" onClick={() => { select(undefined); showBonuses(false) }}>
          <ArrowLeft />Retour aux dossiers</button>}
        {commercial && !bonuses && !selected && <button className="erp-btn" onClick={() => showBonuses(true)}>Primes chauffeurs</button>}
        <button className="erp-btn" onClick={() => refresh(value => value + 1)}><RefreshCw />Actualiser</button>
      </div>
    </div>
    {error && <p className="erp-failure" role="alert">{error}</p>}
    {bonuses ? <div className="dispatch"><Bonuses version={version} /></div> : selected ?
      detail.data ? <DossierDetail row={detail.data} commercial={commercial} /> : !error && <p role="status">Chargement du dossier…</p>
      : <>
        <div className="monitor-line">
          <div className="monitor-switch">{[['', 'Tous les flux'], ['EXPORT', 'Export'], ['IMPORT', 'Import']].map(([value, label]) =>
            <button key={value} aria-pressed={flow === value} onClick={() => { setFlow(value); changeFilter('dossiers') }}>{label}</button>)}</div>
          <label className="monitor-search"><Search size={17} /><input type="search" maxLength={254}
            aria-label="Rechercher un dossier" placeholder="Client, dossier, booking, conteneur ou BT"
            value={text} onChange={e => { search(e.target.value); go(1) }} /></label>
        </div>
        <div className="monitor-cards">
          {cards.map(([key, Icon]) => <button key={key} className={'erp-panel ' + key} aria-pressed={filter === key}
            onClick={() => changeFilter(key)}><Icon size={20} /><span>{filters[key]}</span><strong>{counts?.[key] ?? '—'}</strong></button>)}
        </div>
        <div className="monitor-totals">
          <span>Conteneurs <b>{counts?.containers ?? '—'}</b></span>
          <span>Terminés <b>{counts?.delivered ?? '—'}</b></span>
          <span>Restants <b>{counts?.remaining ?? '—'}</b></span>
          <button onClick={() => changeFilter('park')}>Au parc <b>{counts?.at_park ?? '—'}</b></button>
        </div>
        <section className="erp-panel">
          <div className="monitor-line"><h2>Dossiers · {data?.count ?? '…'}</h2>
            <select aria-label="Filtrer les dossiers" value={filter} onChange={e => changeFilter(e.target.value as Filter)}>
              {Object.entries(filters).map(([key, label]) => <option key={key} value={key}>
                {label}{counts ? ' (' + counts[key as Filter] + ')' : ''}</option>)}
            </select>
          </div>
          {!data && !error && <p role="status">Chargement des dossiers…</p>}
          {data && !data.count && <p className="erp-empty">
            {flow || text.trim() || filter !== 'dossiers'
              ? 'Aucun dossier dans cette sélection.'
              : 'Aucun dossier import ou export à suivre. Les anciens dossiers sans flux renseigné ne figurent pas ici.'}
          </p>}
          {!!data?.results.length && <Dossiers rows={data.results} open={select} />}
          {data && data.count > pageSize && <Pager count={data.count} page={page} go={go} />}
        </section>
      </>}
  </div>
}

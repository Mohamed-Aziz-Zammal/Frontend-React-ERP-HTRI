import { useState } from 'react'
import { ArrowLeft, Box, FolderOpen, ParkingSquare, RefreshCw, Search, Truck } from 'lucide-react'
import { format } from '../../features/dashboard/data'
import { Bonuses } from '../dispatch/Bonuses'
import { Pager } from '../logistics/Pager'
import { pageSize, useSearchTerm, type Page } from '../logistics/logistics.api'
import { ContainerCard, DossierDetail, Dossiers } from './MonitoringPage'
import { useMonitoring, type Container, type Detail, type Row } from './monitoring'
import './direction.css'

const groups = {
  dossiers: ['dossiers', 'open', 'waiting', 'running', 'finished', 'late', 'soon', 'missing'],
  active: ['active', 'completed'],
  containers: ['containers', 'ready'],
  park: ['park', 'incoming', 'planned'],
} as const
const metrics = [
  ['dossiers', 'Dossiers', FolderOpen], ['active', 'Voyages en cours', Truck],
  ['containers', 'Conteneurs prévus', Box], ['park', 'Au parc HTRI', ParkingSquare],
] as const
const labels = {
  dossiers: 'Tous les dossiers', open: 'Non terminés', waiting: 'Non démarrés', running: 'En cours',
  finished: 'Terminés', late: 'Échéance dépassée', soon: 'Navire sous 24 h', missing: 'Numéros manquants',
  active: 'Voyages en cours', completed: 'Voyages terminés', containers: 'Conteneurs enregistrés',
  ready: 'À affecter', park: 'Au parc', incoming: 'En route vers le parc', planned: 'Passage prévu',
}
type View = keyof typeof labels
type Counts = Record<View | 'remaining' | 'delivered' | 'registered_count', number>
type Line = Container & Pick<Row, 'reference' | 'customer' | 'booking' | 'flow' | 'location' | 'vessel_at'> & { dossier: number }
type Group = { id: number; items: Line[] }
type Activity = { as_of: string; summary: Counts } & (
  | (Page<Row> & { kind: 'dossiers' })
  | (Page<Line> & { kind: 'containers' })
  | (Page<Group> & { kind: 'journeys' | 'items' })
)
type Open = (id: number) => void

function Unit({ line, open }: { line: Line; open: Open }) {
  const trip = line.trips.at(-1)
  return <div className="direction-unit">
    <div className="monitor-line">
      <span><b>{line.customer}</b> · {line.flow} · {line.location}<small>{line.booking} · {line.reference}</small></span>
      <button className="erp-btn" onClick={() => open(line.dossier)}>Voir le dossier</button>
    </div>
    <ContainerCard item={line} parkDatesVisible={line.stage === 'PARKED'} />
    <div className="direction-meta">
      {line.stage === 'PARKED' && <span>🅿️ Entrée · {format(line.parked_at, true)}</span>}
      {line.stage === 'PARKED' && line.exit_at && <span>Sortie prévue · {format(line.exit_at, true)}</span>}
      {line.flow === 'EXPORT' && <span>Navire · {format(line.vessel_at, true)}</span>}
      {line.flow === 'IMPORT' && <span>Arrivée · {format(line.vessel_at, true)}</span>}
      {trip?.truck && <span>Camion · {trip.truck}</span>}
      {trip?.trailer && <span>Remorque · {trip.trailer}</span>}
      {line.finished && trip?.ended && <span>Fin · {format(trip.ended, true)}</span>}
    </div>
  </div>
}

function Results({ data, open }: { data: Activity; open: Open }) {
  if (data.kind === 'dossiers') return <Dossiers rows={data.results} open={open} />
  if (data.kind === 'containers') return data.results.map(line => <Unit key={line.id} line={line} open={open} />)
  return data.results.map(group => <article key={group.id} className="direction-load">
    <div className="monitor-line"><h3>Voyage n° {group.items[0].load}
      {group.items.length > 1 && ' · Groupage 2 × 20 pieds'}</h3>
      <b>Priorité {group.items[0].priority}</b>
    </div>
    {group.items.map(line => <Unit key={line.id} line={line} open={open} />)}
  </article>)
}

export function DirectorDashboard() {
  const [view, choose] = useState<View>('dossiers')
  const [flow, changeFlow] = useState('')
  const [text, search] = useState('')
  const [page, go] = useState(1)
  const [selected, select] = useState<number>()
  const [version, refresh] = useState(0)
  const [bonuses, showBonuses] = useState(false)
  const term = useSearchTerm(text)
  const params = new URLSearchParams({ view, page: String(page) })
  if (flow) params.set('flow', flow)
  if (term) params.set('search', term)
  const list = !bonuses && !selected
  const board = useMonitoring<Activity>(list && term !== null ? 'dossier-monitoring/direction/?' + params : '', version)
  const detail = useMonitoring<Detail>(selected ? 'dossier-monitoring/' + selected + '/' : '', version)
  const data = board.data
  const counts = data?.summary
  const error = board.error || detail.error
  const group = metrics.find(([key]) => groups[key].some(value => value === view))![0]
  const count = (key: keyof Counts) => counts?.[key] ?? '—'
  const change = (value: View) => { choose(value); go(1) }
  const captions = {
    dossiers: count('open') + ' ouverts · ' + count('finished') + ' terminés',
    active: count('completed') + ' terminés',
    containers: count('delivered') + ' terminés · ' + count('remaining') + ' restants',
    park: count('incoming') + ' en route · ' + count('planned') + ' prévus',
  }
  return <div className="monitor direction">
    <div className="erp-heading">
      <div><div className="erp-overline">Direction · Lecture seule</div>
        <h1>{selected ? 'Détail du dossier' : bonuses ? 'Primes chauffeurs' : 'Vue d’ensemble'}</h1>
        {!bonuses && <p>Heure de Tunis · Actualisation chaque minute{data && ' · ' + format(data.as_of, true)}</p>}
      </div>
      <div className="erp-buttons">
        {list ? <button className="erp-btn" onClick={() => showBonuses(true)}>Primes chauffeurs</button> :
          <button className="erp-btn" onClick={() => { select(undefined); showBonuses(false) }}><ArrowLeft />Retour au tableau</button>}
        <button className="erp-btn blue" onClick={() => refresh(n => n + 1)}><RefreshCw />Actualiser</button>
      </div>
    </div>
    {error && <p className="erp-failure" role="alert">{error}</p>}
    {bonuses ? <div className="dispatch"><Bonuses version={version} /></div> : selected ?
      detail.data ? <DossierDetail row={detail.data} commercial /> : !error && <p role="status">Chargement du dossier…</p>
      : <>
        <div className="monitor-line">
          <div className="monitor-switch">{[['', 'Tous les flux'], ['EXPORT', 'Export'], ['IMPORT', 'Import']].map(([key, label]) =>
            <button key={key} aria-pressed={flow === key} onClick={() => {
              changeFlow(key); go(1)
              if (key === 'IMPORT' && (view === 'soon' || view === 'late')) change('dossiers')
            }}>{label}</button>)}</div>
          <label className="monitor-search"><Search size={16} /><input type="search" maxLength={254}
            aria-label="Rechercher un dossier" placeholder="Client, dossier, booking, conteneur ou BT"
            value={text} onChange={e => { search(e.target.value); go(1) }} /></label>
        </div>
        <div className="monitor-cards">
          {metrics.map(([key, title, Icon]) => <button className="erp-panel" key={key} aria-pressed={group === key}
            onClick={() => change(key)}><Icon /><span>{title}</span><strong>{count(key)}</strong><small>{captions[key]}</small></button>)}
        </div>
        <div className="direction-alerts">
          <b>À surveiller</b>
          {(['late', 'soon', 'missing', 'ready'] as const).map(key =>
            <button key={key} data-urgent={key === 'late' && !!counts?.late} disabled={!counts?.[key]}
              onClick={() => change(key)}><strong>{count(key)}</strong>
              {{ late: 'Exports en retard', soon: 'Navire sous 24 h', missing: 'Dossiers à numéroter',
                ready: 'Conteneurs à affecter' }[key]}</button>)}
        </div>
        <section className="erp-panel direction-results">
          <div className="monitor-line">
            <h2>{labels[view]} · {data?.count ?? '…'}</h2>
            <select aria-label="Filtrer la liste" value={view} onChange={e => change(e.target.value as View)}>
              {groups[group].map(key => <option key={key} value={key}>{labels[key]} ({count(key === 'containers' ? 'registered_count' : key)})</option>)}
            </select>
          </div>
          {term && <p>La recherche inclut les dossiers correspondants et leurs groupages complets.</p>}
          {group === 'active' && <p>Voyages transmis à Ali. Un groupage est terminé quand les deux conteneurs ont terminé leur parcours.</p>}
          {group === 'containers' && <p>Seuls les conteneurs numérotés figurent dans cette liste.</p>}
          {group === 'park' && <p>Seule une entrée confirmée compte dans le stock du parc.</p>}
          {!data && !error && <p role="status">Chargement du suivi…</p>}
          {data && !data.count && <p className="erp-empty">{!flow && !text && view === 'dossiers'
            ? 'Aucun dossier import ou export à suivre.' : 'Aucun résultat dans cette sélection.'}</p>}
          {!!data?.count && <Results data={data} open={select} />}
          {data && data.count > pageSize && <Pager count={data.count} page={page} go={go} />}
        </section>
      </>}
  </div>
}

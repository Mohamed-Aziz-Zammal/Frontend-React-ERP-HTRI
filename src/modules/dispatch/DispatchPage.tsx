import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { format } from '../../features/dashboard/data'
import { explain, pageSize, useResource, useSearchTerm, type Page } from '../logistics/logistics.api'
import { Pager } from '../logistics/Pager'
import { BonusForm, Bonuses } from './Bonuses'
import { Resources } from './Resources'
import { Drivers } from './Drivers'
import { StageBadge, StageEmoji } from '../planning/StageBadge'
import type { Item, Write } from './types'
import './dispatch.css'

const tabs = { active: 'En cours', waiting: 'À affecter', client: 'Vers le client', onsite: 'Chez le client',
  planned: 'Passage au parc prévu', incoming: 'Vers le parc', park: 'Au parc', port: 'Vers le port',
  delivered: 'Livrés au port', finished: 'Terminés' }
type Tab = keyof typeof tabs | 'resources' | 'bonuses' | 'drivers'
type Board = Page<Item> & { counts: Record<string, number> }
const parkTabs = ['park', 'incoming', 'planned'] as const
const mainTabs = ['active', 'waiting', 'park', 'finished'] as const
const symbols = { active: '🚚', waiting: '🟡', client: '🔵', onsite: '🏭', planned: '📅',
  incoming: '🚛', park: '🅿️', port: '🚛', delivered: '✅', finished: '✅' }

function actionTitle(item: Item) {
  if (item.current.status === 'PLANNED') return item.exit_at ? 'Affecter la sortie' : 'Choisir le chauffeur'
  if (item.next) return 'Mettre à jour la situation'
  if (item.stage === 'PARKED') return 'Voir le séjour'
  return 'Historique et primes'
}

function DispatchGuide() {
  return <details className="erp-panel dispatch-guide">
    <summary>Guide de première utilisation</summary>
    <ol>
      <li><b>Choisir un voyage.</b> Ouvrez « Voyages à affecter » pour voir les groupages par priorité.
        Cliquez sur « Choisir le chauffeur et le matériel ». Les compteurs du suivi indiquent des conteneurs.</li>
      <li><b>Affecter.</b> Vérifiez le début et la fin en heure de Tunis. Recherchez un chauffeur, un camion et une remorque.
        Vérifiez les trois choix puis confirmez. Pour deux conteneurs groupés, une seule affectation suffit au départ.</li>
      <li><b>Suivre par téléphone.</b> Cliquez sur « Mettre à jour la situation » pour le conteneur concerné. Cliquez sur « Démarrer » au départ réel,
        puis confirmez chaque étape annoncée par le chauffeur, y compris pour le deuxième conteneur du groupage.
        Vérifiez le trajet avant de choisir « Passer par le parc » ou « Passer en direct ».</li>
      <li><b>Passer au parc.</b> Confirmez l’entrée après dépose. Les ressources sont libérées pour ce trajet.
        Dans « Au parc », programmez la sortie si Afif ne l’a pas déjà fait. Affectez les ressources de chaque sortie,
        puis confirmez le départ effectif.</li>
      <li><b>Terminer.</b> En export, confirmez la livraison au port. En import, confirmez la restitution du vide.
        Dans la fiche, choisissez « Ajouter une prime chauffeur » et vérifiez le BT. Pour une prime commune,
        enregistrez-la une seule fois. Vérifiez « Primes de la semaine » du lundi au dimanche.</li>
      <li><b>Gérer les chauffeurs.</b> Dans « Chauffeurs », cherchez le nom ou le téléphone dans les deux listes.
        Réactivez une fiche archivée ou ajoutez un nouveau chauffeur. L’archivage conserve tout l’historique.</li>
    </ol>
  </details>
}

function ParkInfo({ item, write }: { item: Item; write: Write }) {
  const minutes = item.park_minutes ?? 0
  const left = item.vessel_minutes
  return <div className="dispatch-park">
    <p>Entrée au parc · {format(item.parked_at, true)} · {Math.floor(minutes / 60)} h {minutes % 60} min</p>
    {left !== null && <b className={left < 0 ? 'late' : left <= 1440 ? 'soon' : 'safe'}>
      {left < 0 ? 'Échéance dépassée' : left <= 1440 ? 'Navire dans les 24 h' : 'Navire prévu'} · {format(item.vessel_at, true)}
    </b>}
    {item.exit_at ? <p className="dispatch-exit">📅 Sortie prévue · {format(item.exit_at, true)} · {item.current.driver || 'À affecter'}</p> :
      <form className="dispatch-line" onSubmit={event => {
        event.preventDefault()
        write(item, 'departure', { departure: new FormData(event.currentTarget).get('departure') }, 'Sortie programmée. Voyage à affecter.')
      }}>
        <b>🟡 Sortie à programmer</b>
        <label>Départ du parc (Tunis)<input type="datetime-local" name="departure" required min={item.parked_at?.slice(0, 16)} /></label>
        <button className="erp-btn blue">Programmer la sortie</button>
      </form>}
  </div>
}

function ItemSummary({ item }: { item: Item }) {
  return <div className="dispatch-summary">
    <div><strong>{item.container_number}</strong><small>{item.flow} · {item.container_type || '—'} · {item.full ? 'Plein' : 'Vide'}</small></div>
    <div><b>{item.customer}</b><small>{item.booking_reference} · {item.destination}</small></div>
    <div><b>{item.current.bt}</b><small>Priorité {item.priority} · Voyage {item.load}{item.grouped && ' · 2 × 20 pieds'}</small></div>
    <div><StageBadge stage={item.stage} label={item.label} />
      <small>{item.route === 'PARK' ? 'Via parc HTRI' : 'Direct'}</small></div>
  </div>
}

function Detail({ item, write, version }: { item: Item; write: Write; version: number }) {
  const trip = item.current
  const toPark = item.route === 'DIRECT'
  const parked = item.stage === 'PARKED'
  return <>
    <section className="erp-panel dispatch-form">
      <ItemSummary item={item} />
      {item.grouped && <p className="dispatch-hint">Groupage · L’affectation est commune.
        Les étapes sont à confirmer séparément pour chaque conteneur.</p>}
      <p>Itinéraire · {item.flow === 'EXPORT'
        ? ['Dépôt', item.destination, ...(item.route === 'PARK' ? ['Parc HTRI'] : []), 'Port'].join(' → ')
        : ['Port', ...(item.route === 'PARK' ? ['Parc HTRI'] : []), item.destination, item.return_location].join(' → ')}</p>
      <p>{item.flow === 'EXPORT' ? 'Rendez-vous client' : 'Arrivée au port'} · {format(item.appointment, true)}
        {item.flow === 'EXPORT' ? ' · Navire ' + format(item.vessel_at, true) :
          ' · Retour du vide : ' + item.shipping_line + ' · ' + item.return_location}</p>
      {parked && <ParkInfo item={item} write={write} />}
      {trip.driver && <div className="dispatch-assignment">
        <b>{parked && !item.exit_at ? 'Dernier voyage' : 'Affectation'} · {trip.driver} {trip.phone}</b>
        <p>Camion {trip.truck} · Remorque {trip.trailer}</p>
        <p>Prévu du {format(trip.start, true)} au {format(trip.end, true)}</p>
        {trip.started && <p>Départ réel · {format(trip.started, true)}{trip.ended && ' · Fin ' + format(trip.ended, true)}</p>}
      </div>}
      {item.previous && <p>Avant le parc · {item.previous.bt} · {item.previous.driver} · {item.previous.truck} · {item.previous.trailer}</p>}
      {item.next && <div className="dispatch-call">
        <div><b>📞 Point avec le chauffeur</b>
          <p>Confirmez uniquement si le chauffeur signale cette étape pour {item.container_number}.</p>
        </div>
        <button className="erp-btn blue" onClick={() => {
          if (['PARKED', 'DELIVERED', 'RETURNED'].includes(item.next!) &&
            !window.confirm('Confirmer « ' + item.next_label + ' » et terminer ce voyage ?')) return
          write(item, 'advance', { expected: item.next }, 'Étape enregistrée · ' + item.next_label)
        }}><StageEmoji stage={item.next} />{trip.status === 'ASSIGNED' ? 'Démarrer' : 'Confirmer'} · {item.next_label}<ArrowRight /></button>
      </div>}
      {item.can_reroute && <details><summary>Modifier le trajet</summary>
        <button className="erp-btn" onClick={() =>
          write(item, 'reroute', { destination: toPark ? 'PARK' : 'DIRECT' }, 'Trajet modifié.')}>
          {toPark ? 'Passer par le parc' : 'Passer en direct'}</button>
      </details>}
    </section>
    {trip.status === 'PLANNED' && <Resources item={item} write={write} version={version} />}
    <BonusForm item={item} write={write} />
    <section className="erp-panel"><h2>Historique du conteneur</h2>
      {!item.events?.length && <p>Aucune étape enregistrée.</p>}
      {item.events?.map(event => <div className="dispatch-line" key={event.id}>
        <span>{format(event.at, true)} · {event.user}</span><b>{event.description}</b><small>{event.bt}</small>
      </div>)}
    </section>
  </>
}

export function DispatchPage({ parkOnly = false, plannerPark = false, fleetOnly = false }: {
  parkOnly?: boolean; plannerPark?: boolean; fleetOnly?: boolean
}) {
  const [params, navigate] = useSearchParams()
  const selected = !parkOnly && !fleetOnly && /^\d+$/.test(params.get('item') || '') ? params.get('item') : null
  const [tab, setTab] = useState<Tab>(fleetOnly ? 'resources' : parkOnly ? 'park' : 'active')
  const [expanded, expand] = useState(false)
  const [page, go] = useState(1)
  const [text, search] = useState('')
  const query = useSearchTerm(text)
  const [version, refresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, notify] = useState('')
  const [error, report] = useState('')
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  const list = !selected && tab in tabs
  const path = plannerPark ? 'dispatch/park/?' : 'dispatch/?tab=' + tab + '&'
  const metrics = parkOnly ? parkTabs : expanded ? Object.keys(tabs) as (keyof typeof tabs)[] : mainTabs
  const board = useResource<Board>(list && query !== null ? path + 'page=' + page + '&search=' + encodeURIComponent(query) : '', version)
  const detail = useResource<Item>(selected ? 'dispatch/' + selected + '/' : '', version)
  const data = board.data
  const failure = error || board.error || detail.error

  function reset() {
    report('')
    notify('')
  }
  function switchTab(next: Tab) {
    go(1)
    reset()
    search('')
    setTab(next)
  }
  const write: Write = async (item, action, body, message) => {
    if (pending.current) return
    const request = new AbortController()
    pending.current = request
    setBusy(true)
    reset()
    try {
      await apiRequest('dispatch/' + item.id + '/' + action + '/', { method: 'POST', body, signal: request.signal })
      if (!request.signal.aborted) {
        notify(message)
        refresh(value => value + 1)
      }
    } catch (reason) {
      if (!request.signal.aborted) report(explain(reason, true))
    } finally {
      pending.current = null
      if (!request.signal.aborted) setBusy(false)
    }
  }

  return <fieldset className="dispatch" disabled={busy} aria-busy={busy}>
    <div className="erp-heading">
      <div><div className="erp-overline">Transport · Heure de Tunis</div>
        <h1>{fleetOnly ? 'Parc automobile' : parkOnly ? 'Parc HTRI' : 'Exécution des voyages'}</h1></div>
      <div className="erp-buttons">
        {!parkOnly && !selected && <Link className="erp-btn blue" to="/dispatch-inbox">Voyages à affecter<ArrowRight /></Link>}
        {selected && <button className="erp-btn" onClick={() => { reset(); navigate({}) }}><ArrowLeft />Retour au suivi</button>}
        <button className="erp-btn" onClick={() => { reset(); refresh(version + 1) }}><RefreshCw />Actualiser</button>
      </div>
    </div>
    {plannerPark && <p>Seuls les conteneurs dont l’entrée a été confirmée sont ici. Le tableau de bord affiche aussi les passages prévus et les arrivées en route.</p>}
    {fleetOnly && <p className="dispatch-hint">Vérifiez les ressources disponibles sur le créneau choisi. Pour les réserver, ouvrez « Voyages à affecter ».</p>}
    {!fleetOnly && !parkOnly && !selected && <DispatchGuide />}
    {!fleetOnly && !parkOnly && !selected && <div className="dispatch-tabs">
      {([['active', 'Suivi des conteneurs'], ['resources', 'Disponibilités'], ['drivers', 'Chauffeurs'], ['bonuses', 'Primes de la semaine']] as const)
        .map(([key, title]) => <button key={key} aria-pressed={key === 'active' ? list : key === tab}
          onClick={() => switchTab(key)}>{title}</button>)}
    </div>}
    {notice && <p role="status" className="dispatch-notice">{notice}</p>}
    {failure && <p role="alert" className="erp-failure">{failure}</p>}
    {selected && detail.data && <Detail item={detail.data} write={write} version={version} />}
    {selected && !detail.data && !detail.error && <p role="status">Chargement du voyage…</p>}
    {!selected && tab === 'resources' && <Resources write={write} version={version} />}
    {!selected && tab === 'drivers' && <Drivers version={version} />}
    {!selected && tab === 'bonuses' && <Bonuses version={version} />}
    {list && <>
      {parkOnly && !plannerPark && <p>Seul « Au parc » compte les entrées confirmées. Les deux autres listes permettent d’anticiper les arrivées.</p>}
      {!parkOnly && <div className="dispatch-line"><b>Conteneurs · Tous les dossiers</b>
        <button className="erp-btn" aria-expanded={expanded} onClick={() => {
          if (expanded && !mainTabs.some(key => key === tab)) switchTab('active')
          expand(!expanded)
        }}>{expanded ? 'Réduire les filtres' : 'Toutes les étapes'}</button>
      </div>}
      {!plannerPark && <div className={'dispatch-metrics' + (parkOnly ? ' park-counts' : '')}>{metrics.map(key =>
        <button key={key} data-stage={key} aria-pressed={tab === key} onClick={() => switchTab(key)}>
          <span><span aria-hidden="true">{symbols[key]} </span>{tabs[key]}</span><strong>{data?.counts?.[key] ?? '—'}</strong></button>)}</div>}
      <section className="erp-panel">
        <div className="dispatch-line"><h2>{tabs[tab as keyof typeof tabs]} · {data?.count ?? '…'}</h2>
          <input type="search" value={text} maxLength={254} placeholder="Client, conteneur, booking ou BT"
            aria-label="Rechercher un voyage" onChange={e => { search(e.target.value); go(1) }} /></div>
        {!data && !board.error && <p role="status">Chargement…</p>}
        {data?.count === 0 && <p className="erp-empty">{tab === 'park' && !text
          ? 'Aucun conteneur au parc. Confirmez la dépose dans le suivi pour enregistrer une entrée.'
          : 'Aucun conteneur dans cette sélection.'}</p>}
        {data?.results.map(item => <article key={item.id}>
          <ItemSummary item={item} />
          {item.stage === 'PARKED' && <ParkInfo item={item} write={write} />}
          {parkOnly && !plannerPark && item.exit_at && <Link className="erp-btn blue" to={'/dispatch?item=' + item.id}>
            {item.current.status === 'PLANNED' ? 'Affecter la sortie' : 'Suivre la sortie'}<ArrowRight /></Link>}
          {parkOnly && tab !== 'park' && <Link className="erp-btn" to={'/dispatch?item=' + item.id}>{actionTitle(item)}<ArrowRight /></Link>}
          {!parkOnly && <div className="dispatch-line">
            <span>{item.current.driver && item.current.status !== 'COMPLETED' ?
              [item.current.driver, item.current.truck, item.current.trailer].join(' · ') : format(item.appointment, true)}</span>
            <button className="erp-btn blue" onClick={() => { reset(); navigate({ item: String(item.id) }) }}>
              {actionTitle(item)}<ArrowRight /></button>
          </div>}
        </article>)}
        {data && data.count > pageSize && <Pager count={data.count} page={page} go={go} />}
      </section>
    </>}
  </fieldset>
}

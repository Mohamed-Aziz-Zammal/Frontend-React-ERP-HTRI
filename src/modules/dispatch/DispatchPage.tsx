import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { format } from '../../features/dashboard/data'
import { explain, pageSize, useResource, useSearchTerm, type Page } from '../logistics/logistics.api'
import { Pager } from '../logistics/Pager'
import { BonusForm, Bonuses } from './Bonuses'
import { Resources } from './Resources'
import { StageBadge } from '../planning/StageBadge'
import type { Item, Write } from './types'
import './dispatch.css'

const tabs = { active: 'En cours', waiting: 'À affecter', park: 'Au parc', client: 'Vers le client',
  onsite: 'Chez le client', port: 'Vers le port', delivered: 'Livrés au port', finished: 'Terminés' }
type Tab = keyof typeof tabs | 'resources' | 'bonuses'
type Board = Page<Item> & { counts: Record<string, number> }

function ParkInfo({ item, write }: { item: Item; write: Write }) {
  const minutes = item.park_minutes ?? 0
  const left = item.vessel_minutes
  return <div className="dispatch-park">
    <p>Entrée au parc · {format(item.parked_at, true)} · {Math.floor(minutes / 60)} h {minutes % 60} min</p>
    {left !== null && <b className={left < 0 ? 'late' : left <= 1440 ? 'soon' : 'safe'}>
      {left < 0 ? 'Échéance dépassée' : left <= 1440 ? 'Navire dans les 24 h' : 'Navire prévu'} · {format(item.vessel_at, true)}
    </b>}
    {item.exit_at ? <p>Sortie prévue · {format(item.exit_at, true)} · {item.current.driver || 'À affecter'}</p> :
      <form className="dispatch-line" onSubmit={event => {
        event.preventDefault()
        write(item, 'departure', { departure: new FormData(event.currentTarget).get('departure') }, 'Sortie programmée. Voyage à affecter.')
      }}>
        <label>Départ du parc (Tunis)<input type="datetime-local" name="departure" required min={item.parked_at?.slice(0, 16)} /></label>
        <button className="erp-btn blue">Programmer la sortie</button>
      </form>}
  </div>
}

function ItemSummary({ item, plannerPark }: { item: Item; plannerPark?: boolean }) {
  return <div className="dispatch-summary">
    <div><strong>{item.container_number}</strong><small>{item.flow} · {item.container_type || '—'} · {item.full ? 'Plein' : 'Vide'}</small></div>
    <div><b>{item.customer}</b><small>{item.booking_reference} · {item.destination}</small></div>
    <div><b>{item.current.bt}</b><small>Priorité {item.priority} · Voyage {item.load}{item.grouped && ' · 2 × 20 pieds'}</small></div>
    <div>{plannerPark ? <StageBadge stage={item.stage} label={item.label} /> :
      <span className="dispatch-status">{item.label}</span>}<small>{item.route === 'PARK' ? 'Via parc HTRI' : 'Direct'}</small></div>
  </div>
}

function Detail({ item, write, version }: { item: Item; write: Write; version: number }) {
  const trip = item.current
  const toPark = item.route === 'DIRECT'
  const parked = item.stage === 'PARKED'
  return <>
    <section className="erp-panel dispatch-form">
      <ItemSummary item={item} />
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
      <div className="erp-buttons">
        {item.next && <button className="erp-btn blue" onClick={() => {
          if (['PARKED', 'DELIVERED', 'RETURNED'].includes(item.next!) &&
            !window.confirm('Confirmer « ' + item.next_label + ' » et terminer ce voyage ?')) return
          write(item, 'advance', { expected: item.next }, 'Étape enregistrée · ' + item.next_label)
        }}>{trip.status === 'ASSIGNED' ? 'Démarrer' : 'Confirmer'} · {item.next_label}<ArrowRight /></button>}
        {item.can_reroute && <button className="erp-btn" onClick={() =>
          write(item, 'reroute', { destination: toPark ? 'PARK' : 'DIRECT' }, 'Trajet modifié.')}>
          {toPark ? 'Passer par le parc' : 'Passer en direct'}</button>}
      </div>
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

export function DispatchPage({ parkOnly = false, plannerPark = false }: { parkOnly?: boolean; plannerPark?: boolean }) {
  const [params, navigate] = useSearchParams()
  const selected = !parkOnly && /^\d+$/.test(params.get('item') || '') ? params.get('item') : null
  const [tab, setTab] = useState<Tab>(parkOnly ? 'park' : 'active')
  const [page, go] = useState(1)
  const [text, search] = useState('')
  const query = useSearchTerm(text)
  const [version, refresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, notify] = useState('')
  const [error, report] = useState('')
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  const list = !selected && tab !== 'resources' && tab !== 'bonuses'
  const path = parkOnly ? 'dispatch/park/?' : 'dispatch/?tab=' + tab + '&'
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
        <h1>{parkOnly ? 'Parc HTRI' : 'Exécution des voyages'}</h1></div>
      <div className="erp-buttons">
        {selected && <button className="erp-btn" onClick={() => { reset(); navigate({}) }}><ArrowLeft />Retour au suivi</button>}
        <button className="erp-btn" onClick={() => { reset(); refresh(version + 1) }}><RefreshCw />Actualiser</button>
      </div>
    </div>
    {plannerPark && <p>Seuls les conteneurs dont l’entrée a été confirmée sont ici. Le tableau de bord affiche aussi les passages prévus et les arrivées en route.</p>}
    {!parkOnly && !selected && <div className="dispatch-tabs">
      {([['active', 'Suivi des conteneurs'], ['resources', 'Disponibilités'], ['bonuses', 'Primes de la semaine']] as const)
        .map(([key, title]) => <button key={key} aria-pressed={key === 'active' ? list : key === tab}
          onClick={() => switchTab(key)}>{title}</button>)}
    </div>}
    {notice && <p role="status" className="dispatch-notice">{notice}</p>}
    {failure && <p role="alert" className="erp-failure">{failure}</p>}
    {selected && detail.data && <Detail item={detail.data} write={write} version={version} />}
    {selected && !detail.data && !detail.error && <p role="status">Chargement du voyage…</p>}
    {!selected && tab === 'resources' && <Resources write={write} version={version} />}
    {!selected && tab === 'bonuses' && <Bonuses version={version} />}
    {list && <>
      {!parkOnly && <div className="dispatch-metrics">{(Object.keys(tabs) as (keyof typeof tabs)[]).map(key =>
        <button key={key} aria-pressed={tab === key} onClick={() => switchTab(key)}>
          {tabs[key]}<strong>{data?.counts?.[key] ?? '—'}</strong></button>)}</div>}
      <section className="erp-panel">
        <div className="dispatch-line"><h2>{tabs[tab as keyof typeof tabs]} · {data?.count ?? '…'}</h2>
          <input type="search" value={text} maxLength={254} placeholder="Client, conteneur, booking ou BT"
            aria-label="Rechercher un voyage" onChange={e => { search(e.target.value); go(1) }} /></div>
        {!data && !board.error && <p role="status">Chargement…</p>}
        {data?.count === 0 && <p className="erp-empty">Aucun conteneur dans cette sélection.</p>}
        {data?.results.map(item => <article key={item.id}>
          <ItemSummary item={item} plannerPark={plannerPark} />
          {item.stage === 'PARKED' && <ParkInfo item={item} write={write} />}
          {!parkOnly && <div className="dispatch-line">
            <span>{item.current.driver && item.current.status !== 'COMPLETED' ?
              [item.current.driver, item.current.truck, item.current.trailer].join(' · ') : format(item.appointment, true)}</span>
            <button className="erp-btn" onClick={() => { reset(); navigate({ item: String(item.id) }) }}>
              {item.current.status === 'PLANNED' ? 'Affecter' : 'Ouvrir le suivi'}<ArrowRight /></button>
          </div>}
        </article>)}
        {data && data.count > pageSize && <Pager count={data.count} page={page} go={go} />}
      </section>
    </>}
  </fieldset>
}

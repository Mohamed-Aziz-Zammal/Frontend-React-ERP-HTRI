import { useEffect, useRef, useState } from 'react'
import { RefreshCw, Send, Truck, X } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { Link } from 'react-router'
import { format } from '../../features/dashboard/data'
import { explain, pageSize, useResource, useSearchTerm, type Page } from '../logistics/logistics.api'
import { Pager } from '../logistics/Pager'
import { StageBadge } from './StageBadge'
import './planning.css'

type Candidate = {
  id: number; flow: 'EXPORT' | 'IMPORT'; container_number: string; container_type: string; can_pair: boolean
  customer: string; destination: string; appointment: string; vessel_at: string; dossier_reference: string
  booking_reference: string; bt_number: string | null
}
type Item = Candidate & { approved: boolean; item_id: number; stage?: string; route?: 'DIRECT' | 'PARK' }
type Load = { id: number; priority: number; route: 'DIRECT' | 'PARK'; sent_at: string | null; items: Item[]; park_exit?: boolean }
type Tab = 'prepare' | 'approve' | 'sent' | 'inbox'
type Write = (path: string, body: object, success: (result: Load) => void) => void
const titles = { prepare: 'À préparer', approve: 'À valider', sent: 'Envoyés à Ali', inbox: 'Voyages à affecter' }

function Details({ row }: { row: Candidate }) {
  return <div className="plan-info">
    <div><strong>{row.container_number}</strong><small>{row.container_type || 'Type non renseigné'} · {row.flow}</small></div>
    <div><b>{row.customer}</b><small>{row.destination}</small></div>
    <div><b>{format(row.appointment, true)}</b><small>{row.flow === 'IMPORT' ? 'Arrivée au port' :
      'Rendez-vous client · Navire ' + format(row.vessel_at, true)}</small></div>
    <div><span>{row.bt_number || 'BT à la validation'}</span><small>{row.dossier_reference} · {row.booking_reference}</small></div>
  </div>
}

function PriorityInput({ value, change }: { value: string; change: (value: string) => void }) {
  return <label>Priorité<input type="number" min={1} max={2147483647} required value={value}
    onChange={e => change(e.target.value)} /></label>
}

function LoadCard({ load, write, notify, inbox }: { load: Load; write: Write; notify: (value: string) => void; inbox: boolean }) {
  const [priority, change] = useState(String(load.priority))
  const remaining = load.items.filter(item => !item.approved).length
  const splitRoute = inbox && load.items.some(row => row.route && row.route !== load.route)
  const base = 'planning/' + load.id + '/'
  return <section className="erp-panel plan-card">
    <div className="plan-tools">
      <span className="plan-rank">N° {load.priority}</span>
      <h2>{load.park_exit ? 'Sortie du parc' : load.items.length === 2 ? 'Groupage · 2 × 20 pieds' : 'Voyage individuel'}</h2>
      {(!load.sent_at || inbox) && <span className="erp-tag">
        {splitRoute ? 'Trajets différents' : load.route === 'DIRECT' ? 'Direct' : 'Via parc HTRI'}
      </span>}
      {load.sent_at ? <span>Envoyé le {format(load.sent_at, true)}</span> :
        <form className="plan-tools" onSubmit={event => {
          event.preventDefault()
          write(base + 'priority/', { priority: Number(priority) }, () => notify('Priorité enregistrée.'))
        }}>
          <PriorityInput value={priority} change={change} />
          <button className="erp-btn" disabled={Number(priority) === load.priority}>Reclasser</button>
        </form>}
    </div>
    {load.items.map(row => <div key={row.item_id} className="plan-line">
      <Details row={row} />
      {splitRoute && <b>{(row.route ?? load.route) === 'DIRECT' ? 'Direct' : 'Via parc HTRI'}</b>}
      {row.approved && !inbox ? <div>
        <StageBadge stage={row.stage || (load.sent_at ? 'READY' : 'APPROVED')} />
        {load.sent_at && <p>{(row.route ?? load.route) === 'DIRECT' ? 'Direct' : 'Via parc HTRI'}</p>}
      </div> :
        row.approved ? <StageBadge stage={load.park_exit ? 'PARKED' : 'READY'} /> :
        <button type="button" className="erp-btn blue" onClick={() => write(base + 'approve/',
          { item_id: row.item_id }, result => notify(result.sent_at
            ? 'Voyage transmis à Ali.' : 'Conteneur validé. Validez le second pour transmettre le voyage.'))}>
          <Send />{remaining === 1 ? 'Valider et envoyer à Ali' : 'Valider ce conteneur'}
        </button>}
    </div>)}
    {inbox && <Link className="erp-btn blue" to={'/dispatch?item=' + load.items[0].item_id}>
      <Truck />{load.park_exit ? 'Affecter la sortie' : 'Choisir le chauffeur et le matériel'}
    </Link>}
    {!load.sent_at && <button type="button" className="erp-btn" onClick={() => {
      if (window.confirm('Replacer les conteneurs dans « À préparer » et annuler les validations de ce brouillon ? Les BT existants sont conservés.')) {
        write(base + 'reset/', {}, () => notify('Conteneurs replacés dans « À préparer ».'))
      }
    }}>Reprendre la préparation</button>}
  </section>
}

export function PlanningPage({ inbox = false }: { inbox?: boolean }) {
  const [tab, setTab] = useState<Tab>(inbox ? 'inbox' : 'prepare')
  const [version, reload] = useState(0)
  const [page, go] = useState(1)
  const [text, search] = useState('')
  const [priority, change] = useState('1')
  const [route, choose] = useState('DIRECT')
  const [selected, select] = useState<Candidate[]>([])
  const [notice, notify] = useState('')
  const [failure, report] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  const query = useSearchTerm(text)
  const preparing = tab === 'prepare'
  const candidates = useResource<Page<Candidate>>(preparing && query !== null
    ? 'planning/candidates/?page=' + page + '&search=' + encodeURIComponent(query) : '', version)
  const path = inbox ? 'dispatch-inbox/?page=' + page : 'planning/?page=' + page + (tab === 'sent' ? '&sent=1' : '')
  const loads = useResource<Page<Load>>(preparing ? '' : path, version)
  const { data, error } = preparing ? candidates : loads

  function switchTab(next: Tab) {
    setTab(next)
    go(1)
    search('')
    select([])
    report('')
    notify('')
  }

  const write: Write = async (url, body, success) => {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    notify('')
    report('')
    try {
      const result = await apiRequest<Load>(url, { method: 'POST', body, signal: controller.signal })
      if (controller.signal.aborted) return
      if (!url.endsWith('/reset/') && !Number.isSafeInteger(result?.id)) throw new Error()
      go(1)
      reload(value => value + 1)
      success(result)
    } catch (reason) {
      if (!controller.signal.aborted) report(explain(reason, true))
    } finally {
      request.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return <fieldset className="planning" disabled={busy} aria-busy={busy}>
    <div className="erp-heading">
      <div><div className="erp-overline">Transport · Import et export</div>
        <h1>{inbox ? titles.inbox : 'Programme des voyages'}</h1></div>
      <button type="button" className="erp-btn" onClick={() => { switchTab(tab); reload(version + 1) }}>
        <RefreshCw />Actualiser</button>
    </div>
    {!inbox && <div className="plan-tabs">
      {(['prepare', 'approve', 'sent'] as const).map(key =>
        <button type="button" key={key} aria-pressed={tab === key} onClick={() => switchTab(key)}>{titles[key]}</button>)}
    </div>}
    {notice && <p className="plan-notice" role="status">{notice}</p>}
    {(failure || error) && <p className="erp-failure" role="alert">{failure || error}</p>}
    {preparing && <section className="erp-panel plan-card">
      <div className="plan-tools"><h2>Conteneurs disponibles {data && <span className="erp-tag">{data.count}</span>}</h2>
        <input aria-label="Recherche" type="search" placeholder="Conteneur, client, booking" maxLength={254}
          value={text} onChange={e => { go(1); search(e.target.value) }} /></div>
      <p>Sélectionnez un conteneur ou deux conteneurs de 20 pieds du même flux. Horaires de Tunis.</p>
      {selected.length > 0 && <form className="plan-compose" onSubmit={event => {
        event.preventDefault()
        write('planning/', { priority: Number(priority), route,
          selections: selected.map(({ id, appointment }) => ({ id, appointment })) }, () => {
          switchTab('approve')
          notify('Voyage préparé. Validez chaque conteneur pour envoyer le voyage à Ali.')
        })
      }}>
        <div className="plan-tools">{selected.map(item =>
          <button key={item.id} className="erp-btn" type="button" onClick={() => select(selected.filter(row => row.id !== item.id))}>
            {item.container_number}<X /></button>)}</div>
        <div className="plan-tools">
          <PriorityInput value={priority} change={change} />
          <label>Trajet<select value={route} onChange={e => choose(e.target.value)}>
            <option value="DIRECT">Direct</option><option value="PARK">Via parc HTRI</option>
          </select></label>
          <button className="erp-btn blue"><Truck />{selected.length === 2 ? 'Grouper les deux conteneurs' : 'Préparer le voyage'}</button>
        </div>
      </form>}
      {candidates.data?.results.map(row => {
        const checked = selected.some(item => item.id === row.id)
        const blocked = !checked && selected.length > 0 && (selected.length === 2 || !row.can_pair ||
          !selected[0].can_pair || row.flow !== selected[0].flow)
        return <label key={row.id} className="plan-line" data-blocked={blocked}>
          <input type="checkbox" aria-label={'Sélectionner ' + row.container_number} checked={checked} disabled={blocked}
            onChange={() => select(checked ? selected.filter(item => item.id !== row.id) : [...selected, row])} />
          <Details row={row} />
          <StageBadge stage="VALIDATION" />
        </label>
      })}
    </section>}
    {!preparing && <p>{data?.count ?? '…'} voyage(s) · Priorité 1 en premier · Heure de Tunis</p>}
    {!error && !data && <p role="status">Chargement…</p>}
    {data?.count === 0 && <p className="erp-panel erp-empty">{preparing ? 'Aucun conteneur à préparer.' : 'Aucun voyage dans cette liste.'}</p>}
    {loads.data?.results.map(load => <LoadCard key={load.items[0].item_id} load={load} write={write} notify={notify} inbox={inbox} />)}
    {data && data.count > pageSize && <Pager page={page} go={go} count={data.count} />}
  </fieldset>
}

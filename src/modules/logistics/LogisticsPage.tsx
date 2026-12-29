import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ChevronRight, Container, FolderOpen, RefreshCw, Search, Ship } from 'lucide-react'
import { ContainerList } from './ContainerList'
import { ContainerDetails } from './ContainerDetails'
import { date, listPath, useSearchTerm, type ContainerRow, type Booking, type Dossier, type Page, type Tab, useResource } from './logistics.api'
import { LogisticsDetails } from './LogisticsDetails'
import { Pager } from './Pager'
import './logistics.css'

interface Props { admin: boolean; editor: boolean }

export function LogisticsPage({ admin, editor }: Props) {
  const [params, navigate] = useSearchParams()
  const requested = params.get('tab')
  const tab: Tab = requested === 'containers' || requested === 'bookings' ? requested : 'dossiers'
  const [text, setText] = useState('')
  const query = useSearchTerm(text)
  const [page, setPage] = useState(1)
  const [version, refresh] = useState(0)
  const [selected, select] = useState<number>()
  const [notice, notify] = useState('')
  const list = useRef<HTMLDivElement>(null)
  const booking = tab === 'bookings'
  const Icon = booking ? Ship : FolderOpen
  function path(resource: Tab) {
    return query === null ? '' : listPath(resource, resource === tab ? page : 1, query)
  }
  const containers = useResource<Page<ContainerRow>>(path('containers'), version)
  const dossiers = useResource<Page<Dossier>>(path('dossiers'), version)
  const bookings = useResource<Page<Booking>>(path('bookings'), version)
  const references = booking ? bookings : dossiers
  const current = tab === 'containers'
    ? { kind: 'containers', ...containers } as const
    : { kind: 'references', ...references } as const
  const { kind, data, error } = current
  function reset(next = 1) {
    setPage(next)
    select(undefined)
    notify('')
  }
  function close() {
    list.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus()
    select(undefined)
  }
  function changed(deleted: boolean) {
    if (deleted) close()
    notify(deleted ? 'Suppression effectuée.' : 'Modifications enregistrées.')
    setPage(1)
    refresh(version + 1)
  }

  return <div className="logistics">
    <div className="erp-heading">
      <div><div className="erp-overline">Clients & logistique</div><h1>Logistique</h1>
        <p>Retrouvez une référence, un client ou un scellé.</p></div>
      <button className="erp-btn" onClick={() => { reset(); refresh(version + 1) }}><RefreshCw />Actualiser</button>
    </div>
    <div className="log-tabs">
      {([['dossiers', 'Dossiers', FolderOpen, dossiers], ['bookings', 'Bookings', Ship, bookings],
        ['containers', 'Conteneurs', Container, containers]] as const)
        .map(([key, label, Symbol, result]) => <button key={key} aria-pressed={tab === key}
          onClick={() => { reset(); navigate({ tab: key }, { replace: true }) }}>
          <Symbol />{label}{result.data && <span>{result.data.count}</span>}</button>)}
    </div>
    {notice && <div className="log-success" role="status">{notice}</div>}
    <div className={'log-grid' + (selected ? ' split' : '')}>
      <div ref={list} className="erp-panel log-list">
        <label className="log-search"><Search /><input aria-label="Recherche globale" type="search"
          maxLength={254} placeholder="N° conteneur, référence, client, scellé" value={text}
          onChange={e => { reset(); setText(e.target.value) }} /></label>
        {error ? <div className="erp-failure" role="alert">{error}
          <button className="erp-btn" onClick={() => { reset(); refresh(version + 1) }}>Réessayer</button></div>
          : !data ? <p role="status">Chargement…</p> : !data.results.length ? <p>Aucun résultat.</p> : <>
            {kind === 'containers' ? <ContainerList rows={data.results} selected={selected}
              open={id => { notify(''); select(id) }} /> : <>
              <div className="log-row log-labels"><span>{booking ? 'Booking' : 'Dossier'}</span>
                <span>Client</span><span>{booking ? 'Dossier' : 'Booking'}</span><span>Créé le</span></div>
              {data.results.map(row => {
                const id = 'dossier' in row ? row.dossier : row.id
                return <button className="log-row" key={row.id} aria-pressed={selected === id}
                  onClick={() => { notify(''); select(id) }}>
                  <strong><Icon />{booking ? row.booking_reference : row.dossier_reference}</strong>
                  <span>{row.customer_name}</span>
                  <span>{booking ? row.dossier_reference : row.booking_reference || 'Sans booking'}</span>
                  <span>{date(row.created_at)}</span><ChevronRight /></button>
              })}
            </>}
            <Pager count={data.count} page={page} go={reset} />
          </>}
      </div>
      {selected && tab === 'containers' && <ContainerDetails key={selected} id={selected} query={query ?? ''} close={close} />}
      {selected && tab !== 'containers' && <LogisticsDetails key={[tab, selected, version].join(':')} id={selected} tab={tab}
        editor={editor} admin={admin} close={close} changed={changed} />}
    </div>
  </div>
}

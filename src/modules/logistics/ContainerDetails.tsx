import { useEffect, useRef, useState } from 'react'
import { Building2, Container, Ship, X } from 'lucide-react'
import { date, pageSize, useResource, type Assignment, type ContainerRow, type Page } from './logistics.api'
import { Pager } from './Pager'

function BookingCard({ item, query }: { item: Assignment; query: string }) {
  function highlight(value: string) {
    return query && value.toLowerCase().includes(query.toLowerCase()) ? <mark>{value}</mark> : value
  }
  return <article className="box-booking">
    <div className="log-line">
      <strong><Ship />{highlight(item.booking_reference)}</strong>
      <small>Associé le {date(item.assigned_at)}</small>
    </div>
    <p><Building2 />{highlight(item.customer_name)}</p>
    <dl>
      <div><dt>Dossier</dt><dd>{highlight(item.dossier_reference)}</dd></div>
      <div><dt>N° de scellé</dt><dd>{item.seal_number ? highlight(item.seal_number) : 'Non renseigné'}</dd></div>
    </dl>
  </article>
}

export function ContainerDetails({ id, query, close }: { id: number; query: string; close: () => void }) {
  const panel = useRef<HTMLElement>(null)
  const [version, refresh] = useState(0)
  const [page, setPage] = useState(1)
  const detail = useResource<ContainerRow>('containers/' + id + '/', version)
  const history = useResource<Page<Assignment>>('booking-containers/?container=' + id + '&page=' + page, version)
  const row = detail.data
  const links = history.data
  const error = detail.error || history.error
  useEffect(() => {
    panel.current?.focus({ preventScroll: true })
    panel.current?.scrollIntoView?.({ block: 'nearest' })
  }, [id, page])

  return <section ref={panel} tabIndex={-1} aria-label="Fiche conteneur" className="erp-panel log-detail box-detail">
    <div className="log-line"><h2>Fiche conteneur</h2>
      <button className="erp-icon" aria-label="Fermer la fiche" onClick={close}><X /></button>
    </div>
    {row && <>
      <div className="log-refs">
        <div><Container /><div><small>N° de conteneur</small><strong>{row.container_number}</strong></div></div>
        <div><div><small>Type</small><strong>{row.container_type || '—'}</strong></div></div>
      </div>
      <p>Créé le {date(row.created_at)}</p>
    </>}
    {error ? <div className="erp-failure" role="alert">{error}
      <button className="erp-btn" onClick={() => { setPage(1); refresh(version + 1) }}>Réessayer</button>
    </div> : !links || !row ? <p role="status">Chargement de la fiche…</p> : <>
      <h3>Bookings associés <span className="erp-tag">{links.count}</span></h3>
      {!links.count && <p>Aucun booking associé.</p>}
      {links.results.map(item => <BookingCard key={item.id} item={item} query={query} />)}
      {links.count > pageSize && <Pager count={links.count} page={page} go={setPage} />}
    </>}
  </section>
}

import { useEffect, useRef, useState } from 'react'
import { Building2, Container, FolderOpen, LockKeyhole, Pencil, Ship, Trash2, X } from 'lucide-react'
import type { Customer } from '../customers/customers.types'
import { date, type Dossier, type LinkRow, type Page, type Tab, useResource, pageSize } from './logistics.api'
import { LogisticsDialog } from './LogisticsDialog'
import { Pager } from './Pager'
import { TransportSummary } from './dossier-entry/TransportSummary'

interface Props {
  id: number
  editor: boolean
  admin: boolean
  tab: Tab
  close: () => void
  changed: (deleted: boolean) => void
}

export function LogisticsDetails({ id, tab, editor, admin, close, changed }: Props) {
  const panel = useRef<HTMLElement>(null)
  const [version, retry] = useState(0)
  const [page, setPage] = useState(1)
  const [dialog, show] = useState<'edit' | 'delete'>()
  const { data: row, error } = useResource<Dossier>('dossiers/' + id + '/', version)
  const contact = useResource<Customer>(editor && row ? 'customers/' + row.customer + '/' : '', version)
  const links = useResource<Page<LinkRow>>(row?.booking ?
    'booking-containers/?booking=' + row.booking + '&page=' + page : '', version)
  const client = contact.data
  const containers = links.data
  const title = tab === 'dossiers' ? 'Fiche dossier' : 'Fiche booking'
  const issue = error || links.error || contact.error
  const removable = tab === 'dossiers' ? row?.booking === null : !!row?.booking && containers?.count === 0
  useEffect(() => {
    panel.current?.focus({ preventScroll: true })
    panel.current?.scrollIntoView?.({ block: 'nearest' })
  }, [id])

  return <section className="erp-panel log-detail" aria-label={title} ref={panel} tabIndex={-1}>
    <div className="log-line"><h2>{title}</h2>
      <button aria-label="Fermer la fiche" className="erp-icon" onClick={close}><X /></button></div>
    {issue && <div role="alert" className="erp-failure">{issue}
      <button className="erp-btn" onClick={() => { setPage(1); retry(version + 1) }}>Réessayer</button></div>}
    {!row && !error && <p role="status">Chargement de la fiche…</p>}
    {row && <>
      <div className="log-refs">
        <div><FolderOpen /><div><small>Dossier</small><strong>{row.dossier_reference}</strong></div></div>
        <div><Ship /><div><small>Booking</small><strong>{row.booking_reference || 'Sans booking'}</strong></div></div>
      </div>
      <div className="log-line"><h3>Client</h3>{client?.code && <span className="erp-tag">{client.code}</span>}</div>
      <div className="log-client"><Building2 /><div><strong>{client?.name || row.customer_name}</strong>
        {client && <><p>{[client.phone, client.email].filter(Boolean).join(' · ')}</p><p>{client.address}</p></>}
      </div></div>
      {row.transport && <TransportSummary details={row.transport} />}
      {row.is_locked && <div className="log-lock"><LockKeyhole />
        Références et scellés en lecture seule. Un bon de transport a déjà été créé.</div>}
      <div className="log-line"><h3>Conteneurs {containers && <span className="erp-tag">{containers.count}</span>}</h3>
        {editor && row.is_locked === false && (!row.booking || containers) &&
          <button className="erp-btn" onClick={() => show('edit')}><Pencil />Modifier</button>}
      </div>
      {!row.booking ? <p>Aucun booking associé.</p> : !containers ?
        !links.error && <p>Chargement des conteneurs…</p> : !containers.count ? <p>Aucun conteneur associé.</p> : <>
          <table><thead><tr><th>Numéro</th><th>Type</th><th>N° de scellé</th></tr></thead>
            <tbody>{containers.results.map(link => <tr key={link.id}>
              <td><strong><Container />{link.container_number}</strong></td>
              <td>{link.container_type || '—'}</td><td>{link.seal_number || '—'}</td>
            </tr>)}</tbody></table>
          {containers.count > pageSize && <Pager count={containers.count} page={page} go={setPage} />}
        </>}
      <p className="log-dates">Dossier créé le {date(row.created_at)}
        {row.booking_created_at && ' · Booking créé le ' + date(row.booking_created_at)}</p>
      {admin && row.is_locked === false && removable && <button className="erp-btn log-danger"
        onClick={() => show('delete')}><Trash2 />Supprimer le {tab === 'dossiers' ? 'dossier' : 'booking'}</button>}
      {dialog && <LogisticsDialog row={row} tab={tab} deleting={dialog === 'delete'}
        links={containers?.results || []} cancel={() => show(undefined)} changed={changed} />}
    </>}
  </section>
}

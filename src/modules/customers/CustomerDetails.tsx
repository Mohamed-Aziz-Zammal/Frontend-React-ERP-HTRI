import { useEffect, useRef, useState } from 'react'
import { Building2, CalendarDays, Mail, MapPin, Pencil, Phone, Trash2, X } from 'lucide-react'
import { CustomerForm } from './CustomerForm'
import { DeleteCustomerDialog } from './DeleteCustomerDialog'
import { getCustomer, messageFor } from './customers.api'
import type { Customer } from './customers.types'

const date = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Tunis',
})

export function CustomerDetails({ id, admin, close, changed, deleted, editing, edit }: {
  id: number; admin: boolean; close: () => void; changed: () => void; deleted: () => void
  editing: boolean; edit: (value: boolean) => void
}) {
  const [customer, setCustomer] = useState<Customer>()
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const [confirm, setConfirm] = useState(false)
  const [updated, setUpdated] = useState(false)
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    queueMicrotask(() => {
      if (signal.aborted) return
      getCustomer(id, signal).then(data => {
        if (!signal.aborted) setCustomer(data)
      }).catch(reason => { if (!signal.aborted) setError(messageFor(reason)) })
    })
    return () => controller.abort()
  }, [id, version])
  useEffect(() => {
    panel.current?.focus({ preventScroll: true })
    panel.current?.scrollIntoView?.({ block: 'nearest' })
  }, [id, editing])

  return <section tabIndex={-1} ref={panel} aria-label="Fiche client" className="erp-panel customer-detail">
    {editing && customer ? <CustomerForm customer={customer} cancel={() => edit(false)}
      saved={row => { setCustomer(row); edit(false); setUpdated(true); changed() }} /> : <>
      <div className="customer-head"><h2>Fiche client</h2>
        <button className="erp-icon" aria-label="Fermer la fiche" onClick={close}><X /></button>
      </div>
      {error ? <div role="alert" className="erp-failure">{error}
        <button className="erp-btn" onClick={() => { setError(''); setVersion(version + 1) }}>Réessayer</button></div>
        : !customer ? <p role="status">Chargement de la fiche…</p> : <>
          {updated && <p role="status" className="customer-success">Les informations du client ont été mises à jour.</p>}
          <div className="customer-identity"><span><Building2 /></span><b>{customer.name}</b>
            <small>{customer.code || 'Sans code'}</small></div>
          {([
            [Phone, 'Téléphone', customer.phone], [Mail, 'Adresse électronique', customer.email],
            [MapPin, 'Adresse', customer.address],
            [CalendarDays, 'Créé le', Number.isNaN(Date.parse(customer.created_at)) ? '' : date.format(new Date(customer.created_at))],
          ] as const).map(([Icon, label, value]) => <div className="customer-contact" key={label}>
            <Icon /><div><small>{label}</small>{value || '—'}</div></div>)}
          <button className="erp-btn blue" onClick={() => { setUpdated(false); edit(true) }}><Pencil />Modifier la fiche</button>
          {admin && <button className="erp-btn danger" onClick={() => setConfirm(true)}><Trash2 />Supprimer le client</button>}
          {admin && confirm && <DeleteCustomerDialog customer={customer} cancel={() => setConfirm(false)} deleted={deleted} />}
        </>}
    </>}
  </section>
}


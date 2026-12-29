import { useEffect, useRef, useState } from 'react'
import { deleteCustomer, messageFor } from './customers.api'
import type { Customer } from './customers.types'

export function DeleteCustomerDialog({ customer, cancel, deleted }: {
  customer: Customer; cancel: () => void; deleted: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const pending = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => { node.close(); pending.current?.abort() }
  }, [])

  async function confirm() {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    try {
      await deleteCustomer(customer.id, controller.signal)
      if (!controller.signal.aborted) deleted()
    } catch (reason) {
      if (!controller.signal.aborted) {
        setError(messageFor(reason, 'write'))
        setBusy(false)
        pending.current = null
      }
    }
  }

  return <dialog ref={dialog} className="customer-dialog erp-panel" aria-labelledby="delete-title"
    onCancel={event => { event.preventDefault(); if (!busy) cancel() }}>
    <h2 id="delete-title">Supprimer ce client ?</h2>
    <b>{customer.name} · {customer.code || 'N° ' + customer.id}</b>
    <p>Cette action est irréversible.</p>
    {error && <p className="customer-error" role="alert">{error}</p>}
    <div className="erp-buttons">
      <button className="erp-btn" disabled={busy} onClick={cancel}>{error ? 'Fermer' : 'Annuler'}</button>
      {!error && <button className="erp-btn danger" disabled={busy} onClick={confirm}>{busy ? 'Suppression…' : 'Supprimer'}</button>}
    </div>
  </dialog>
}


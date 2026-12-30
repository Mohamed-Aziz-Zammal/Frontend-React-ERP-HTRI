import { useEffect, useRef, useState, type FormEvent } from 'react'
import { apiRequest } from '../../api/client'
import { explain, type Dossier, type LinkRow, type Tab } from './logistics.api'

interface Props {
  row: Dossier
  tab: Tab
  deleting: boolean
  links: LinkRow[]
  cancel: () => void
  changed: (deleted: boolean) => void
}

export function LogisticsDialog({ row, tab, deleting, links, cancel, changed }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const request = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dossier = tab === 'dossiers'
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => { request.current?.abort(); node.close() }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current) return
    const fields = new FormData(event.currentTarget)
    const value = (key: string) => String(fields.get(key) ?? '').trim()
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    setBusy(true)
    setError('')
    try {
      if (deleting) {
        await apiRequest(tab + '/' + (dossier ? row.id : row.booking) + '/', { method: 'DELETE', signal })
      } else {
        const seals = links.flatMap(link => {
          const seal_number = value('seal-' + link.id)
          return seal_number === link.seal_number ? [] : [{ id: link.id, seal_number, original: link.seal_number }]
        })
        await apiRequest('dossiers/' + row.id + '/corrections/', {
          method: 'PUT', signal, body: {
            original: { dossier_reference: row.dossier_reference, booking_reference: row.booking_reference },
            dossier_reference: value('dossier'), booking_id: row.booking,
            ...(row.booking && { booking_reference: value('booking') }), seals,
          },
        })
      }
      if (!signal.aborted) changed(deleting)
    } catch (reason) {
      if (!signal.aborted) { setError(explain(reason, true)); setBusy(false); request.current = null }
    }
  }

  return <dialog ref={dialog} aria-labelledby="log-title" className="erp-panel log-dialog"
    onCancel={e => { e.preventDefault(); if (!busy) cancel() }}>
    <form onSubmit={submit}>
      <h2 id="log-title">{deleting ? 'Supprimer le ' + (dossier ? 'dossier' : 'booking') + ' ?' : 'Modifier la fiche'}</h2>
      <fieldset disabled={busy}>
        {deleting ? <p>La suppression de <strong>{dossier ? row.dossier_reference : row.booking_reference}</strong> est définitive.</p> : <>
          <p>{row.customer_name}</p>
          <label>Référence dossier<input name="dossier" defaultValue={row.dossier_reference} maxLength={100} required /></label>
          {row.booking && <label>Référence booking<input name="booking" defaultValue={row.booking_reference ?? ''}
            maxLength={100} required /></label>}
          {links.length > 0 && <h3>Scellés des conteneurs affichés</h3>}
          {links.map(link => <label key={link.id}>N° de scellé · {link.container_number}
            <input name={'seal-' + link.id} defaultValue={link.seal_number} maxLength={100} /></label>)}
        </>}
      </fieldset>
      {error && <div role="alert">{error}</div>}
      <div className="erp-buttons">
        <button className="erp-btn" type="button" disabled={busy} onClick={cancel}>Annuler</button>
        <button className={'erp-btn ' + (deleting ? 'log-danger' : 'blue')} disabled={busy}>
          {busy ? 'En cours…' : deleting ? 'Supprimer' : 'Enregistrer'}</button>
      </div>
    </form>
  </dialog>
}

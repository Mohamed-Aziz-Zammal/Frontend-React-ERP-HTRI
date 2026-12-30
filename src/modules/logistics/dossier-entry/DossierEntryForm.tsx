import { useEffect, useRef, useState } from 'react'
import { CheckCircle, Plus, Printer, Save } from 'lucide-react'
import { ApiError } from '../../../api/errors'
import { ContainerSection } from './ContainerSection'
import { Field } from './Field'
import { initialTransport, prepareTransport, type Flow } from './transport'
import { TransportSection } from './TransportSection'
import { TransportSummary } from './TransportSummary'
import { CustomerSection } from './CustomerSection'
import { saveDossier } from './dossierEntry.api'
import { failureMessage, fieldErrors, type Errors } from './dossierEntry.errors'
import type { Customer, Line, Receipt, Selection, Submission } from './dossierEntry.types'
import './dossier-entry.css'

function newLine(key: number): Line {
  return { key, existing: false, selected: null, container: { container_number: '', container_type: '' }, seal_number: '' }
}

function SavedDossier({ result, restart }: { result: Receipt; restart: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  const { customer, booking, dossier, booking_containers: links } = result
  const details = dossier.transport
  return <div className="erp-panel entry-draft receipt">
    <h2 tabIndex={-1} ref={heading} role="status">
      <CheckCircle /> Dossier enregistré avec succès
    </h2>
    <h3>{customer.name}</h3>
    <p>{[customer.code, customer.phone, customer.email, customer.address].filter(Boolean).join(' · ')}</p>
    <h3>Dossier {dossier.dossier_reference} · Booking {booking.booking_reference}</h3>
    <TransportSummary details={details} />
    <p className="transport-next">Étape suivante · {details.next_step === 'COORDINATION' ? 'Coordination avec Amia' : 'Planification avec Afif'}</p>
    <ul>{links.map(row => <li key={row.id}><b>{row.container_number}</b> · {row.container_type || '—'} · Scellé {row.seal_number || '—'}</li>)}</ul>
    <div className="erp-buttons">
      <button type="button" className="erp-btn" onClick={() => window.print()}><Printer />Imprimer</button>
      <button type="button" className="erp-btn blue" onClick={restart}><Plus />Nouveau dossier</button>
    </div>
  </div>
}

export function DossierEntryForm({ onSaved, onCancel, onRestart, onBusy }: {
  onSaved: () => void; onCancel: () => void; onRestart: () => void; onBusy: (busy: boolean) => void
}) {
  const [selection, setSelection] = useState<Selection>({ existing: true, selected: null })
  const [customer, setCustomer] = useState<Customer>({ name: '', code: '', phone: '', email: '', address: '' })
  const [dossier, setDossier] = useState('')
  const [booking, setBooking] = useState('')
  const [lines, setLines] = useState([newLine(1)])
  const [flow, setFlow] = useState<Flow | null>(null)
  const [draft, setDraft] = useState(initialTransport)
  const [errors, setErrors] = useState<Errors>({})
  const [result, setResult] = useState<Receipt | null>(null)
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | null>(null)
  const uncertain = useRef(false)
  const nextId = useRef(2)
  const alert = useRef<HTMLDivElement>(null)

  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => { if (Object.keys(errors).length) alert.current?.focus() }, [errors])

  function prepare(): Submission | undefined {
    if (!flow) {
      setErrors({ form: 'Choisissez Export ou Import.' })
      return
    }
    const issues: Errors = {}
    const transport = prepareTransport(flow, draft, issues)
    if (selection.existing && !selection.selected) issues.customer_id = 'Sélectionnez un client.'
    const numbers = new Set<string>()
    const containers = (flow === 'IMPORT' ? lines : []).map((line, index) => {
      const key = 'containers.' + index
      const number = line.existing ? line.selected?.name : line.container.container_number.trim()
      if (!number) issues[key] = 'Choisissez ou renseignez un conteneur.'
      else if (numbers.has(number)) issues[key] = 'Ce conteneur figure déjà dans le booking.'
      else numbers.add(number)
      const seal_number = line.seal_number.trim()
      return line.existing && line.selected ? { container_id: line.selected.id, seal_number }
        : { container: line.container, seal_number }
    })
    setErrors(issues)
    if (Object.keys(issues).length) return
    return {
      ...(selection.existing && selection.selected ? { customer_id: selection.selected.id } : { customer }),
      dossier_reference: dossier.trim(), booking_reference: booking.trim(), containers, transport,
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (request.current || result) return
    if (uncertain.current && !window.confirm('Le dossier a peut-être déjà été enregistré. Avez-vous vérifié son absence avant de renvoyer la fiche ?')) return
    const payload = prepare()
    if (!payload) return
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    onBusy(true)
    try {
      const saved = await saveDossier(payload, controller.signal)
      if (controller.signal.aborted) return
      setResult(saved)
      onSaved()
    } catch (error) {
      if (controller.signal.aborted) return
      uncertain.current = !(error instanceof ApiError) || error.status < 400 || error.status >= 500
      const fields = error instanceof ApiError && error.status === 400 ? fieldErrors(error.fields) : {}
      setErrors({ form: failureMessage(error, true), ...fields })
    } finally {
      if (!controller.signal.aborted) {
        request.current = null
        setBusy(false)
        onBusy(false)
      }
    }
  }

  if (result) return <SavedDossier result={result} restart={onRestart} />
  const client = selection.existing ? selection.selected?.name : customer.name
  return <form className="erp-panel entry-draft" autoComplete="off" onSubmit={submit} aria-busy={busy}>
    <h2>Fiche de saisie<span className="print-value">Brouillon non enregistré</span></h2>
    <p>Les champs marqués * sont obligatoires. Les dates de création sont automatiques.</p>
    <p>Vous pouvez masquer la fiche. Quitter ou recharger la page efface les données non enregistrées.</p>
    {Object.keys(errors).length > 0 && <div ref={alert} tabIndex={-1} role="alert" className="entry-warning">
      {errors.form || 'Corrigez les champs indiqués avant de continuer.'}
    </div>}
    <fieldset disabled={busy} className="sheet">
      <div className="transport-switch" role="group" aria-label="Sens du transport">
        {(['EXPORT', 'IMPORT'] as const).map(mode => <button key={mode} type="button"
          aria-pressed={mode === flow} onClick={() => { setFlow(mode); setErrors({}) }}>
          <b>{mode === 'EXPORT' ? 'Export' : 'Import'}</b>
          <span>{mode === 'EXPORT' ? 'Chargement chez le client' : 'Livraison et retour du vide'}</span>
        </button>)}
      </div>
      <CustomerSection customer={customer} selection={selection} errors={errors} change={value => {
        if (value.phone !== customer.phone && draft.contact_phone === customer.phone) setDraft({ ...draft, contact_phone: value.phone })
        setCustomer(value)
      }}
        choose={value => {
          setSelection(value)
          setDraft({ ...draft, contact_phone: value.existing ? value.selected?.phone || '' : customer.phone })
          setErrors({})
        }} />
      <h3>2 · Dossier et booking</h3>
      <div className="draft-fields">
        <Field label="Référence dossier" max={100} value={dossier} change={setDossier} required error={errors.dossier_reference} />
        <Field label="Référence booking" max={100} value={booking} change={setBooking} required error={errors.booking_reference} />
      </div>
      {client && <p>Client associé : <b>{client}</b></p>}
      {flow && <TransportSection flow={flow} draft={draft} change={setDraft} errors={errors} />}
      {flow === 'IMPORT' && <>
      <h3>4 · Conteneurs du booking ({lines.length})</h3>
      {errors.containers && <p className="entry-error">{errors.containers}</p>}
      {lines.map((line, index) => <ContainerSection key={line.key} line={line} index={index} errors={errors}
        change={value => setLines(lines.map(item => item.key === line.key ? value : item))}
        remove={lines.length > 1 ? () => { setLines(lines.filter(item => item.key !== line.key)); setErrors({}) } : undefined} />)}
      <button className="erp-btn" type="button" onClick={() => setLines([...lines, newLine(nextId.current++)])}>
        <Plus />Ajouter un conteneur
      </button>
      </>}
      <div className="entry-footer">
        <b>{flow ? `${flow} · 1 booking · ${flow === 'EXPORT' ? draft.expected_quantity || '—' : lines.length} conteneur(s)` : 'Choisissez Export ou Import'}</b>
        <div className="erp-buttons">
          <button className="erp-btn" type="button" onClick={event => {
            if (event.currentTarget.form?.reportValidity() && prepare()) window.print()
          }}><Printer />Imprimer le brouillon</button>
          <button className="erp-btn" type="button" onClick={() => {
            if (window.confirm('Abandonner la saisie et effacer cette fiche ?')) onCancel()
          }}>Annuler</button>
          <button className="erp-btn blue" type="submit"><Save />{busy ? 'Enregistrement en cours…' : 'Enregistrer le dossier'}</button>
        </div>
      </div>
    </fieldset>
  </form>
}

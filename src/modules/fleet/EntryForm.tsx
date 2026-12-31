import { useState, type FormEvent } from 'react'
import { apiRequest } from '../../api/client'
import { ApiError } from '../../api/errors'
import { forms, type Action, type Choices } from './fleet'

type Field = [string, string, string?, boolean?]
const vehicle: Field = ['vehicle', 'Camion', 'select']
const reading: Field[] = [vehicle, ['at', 'Date et heure', 'datetime-local'], ['km', 'Compteur (km)', '1']]
const invoice: Field = ['invoice_number', 'N° facture ou bon', 'text', true]
const supplier: Field = ['supplier', 'Fournisseur', 'text', true]
const repair: Field[] = [...reading, ['reference', 'Référence intervention'], ['description', 'Travaux réalisés'],
  ['cost_type', 'Type de coût', 'select'], ['amount', 'Coût total (TND)', '0.001'], invoice, supplier]
const quantity: Field = ['quantity', 'Quantité', '0.001']
const article: Field = ['article', 'Article', 'select']
const name: Field = ['name', 'Nom']
const code: Field = ['code', 'Code']
const fields: Record<Action, Field[]> = {
  reading,
  fuel: [...reading, ['liters', 'Litres', '0.01'], ['unit_price', 'TND / litre', '0.001'],
    ['driver', 'Chauffeur', 'select', true], invoice, supplier, ['is_full_tank', 'Plein complet', 'checkbox', true]],
  road: [vehicle, ['payment_date', 'Date du paiement', 'date'], ['amount', 'Montant (TND)', '0.001'],
    ['duration_months', 'Durée (mois)', '1'], ['reference', 'N° reçu', 'text', true]],
  repair, oil: [...repair, ['oil_type', 'Huile'], ['quantity_liters', 'Litres d’huile', '0.01']],
  install: [...reading, ['tire', 'Pneu disponible', 'select'], ['position', 'Position', 'select']],
  remove: [...reading, ['installation', 'Montage actif', 'select'], ['removal_reason', 'Motif du démontage']],
  tire: [['inventory_code', 'Code interne'], ['tire_type', 'Type', 'select'], ['brand', 'Marque', 'text', true],
    ['serial_number', 'N° de série', 'text', true]],
  size: [name, ['max_km', 'Durée de vie (km)', '1', true]],
  invoice: [['supplier', 'Fournisseur', 'vendor'], ['invoice_number', 'N° facture'], ['invoice_date', 'Date de facture', 'date']],
  receipt: [['line', 'Ligne à recevoir et solde', 'select'], ['receipt_number', 'N° réception'],
    ['receipt_date', 'Date de réception', 'date'], quantity],
  withdrawal: [article, quantity, ['notes', 'Motif / équipement']],
  supplier: [code, name, ['phone', 'Téléphone', 'tel', true]],
  article: [['reference', 'Référence'], name, ['category', 'Catégorie', 'select'], ['unit', 'Unité', 'select']],
  category: [name], unit: [code, name],
}

function Control({ field, options, prefix = '' }: { field: Field; options: Choices; prefix?: string }) {
  const [key, label, type = 'text', optional] = field
  const props = { name: prefix + key, required: !optional }
  const choices = options[type === 'vendor' ? type : key] ?? []
  const number = ['1', '0.01', '0.001'].includes(type)
  return <label>{label}{optional && type !== 'checkbox' ? ' (facultatif)' : ''}
    {type === 'select' || type === 'vendor'
      ? <select {...props}><option value="">{choices.length ? 'Choisir…' : 'Aucun choix disponible'}</option>
        {choices.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>
      : number ? <input {...props} type="number" min={['km', 'amount', 'unit_price'].includes(key) ? '0' : type} step={type} />
        : <input {...props} type={type} />}
  </label>
}

function InvoiceLine({ id, choices, remove }: { id: number; choices: Choices; remove?: () => void }) {
  const [direct, setDirect] = useState(false)
  const row: Field[] = direct ? [vehicle, ['description', 'Désignation']] : [article]
  return <div className="cost-line">
    <label>Affectation<select value={direct ? 'direct' : 'stock'} onChange={e => setDirect(e.target.value === 'direct')}>
      <option value="stock">Stock à réceptionner</option><option value="direct">Achat direct indépendant</option>
    </select></label>
    {[...row, quantity, ['unit_price', 'Prix unitaire (TND)', '0.001'] as Field].map(field =>
      <Control key={field[0]} field={field} options={choices} prefix={id + '.'} />)}
    {remove && <button type="button" className="erp-btn" onClick={remove}>Retirer</button>}
  </div>
}

function messages(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(messages)
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([key, v]) =>
    messages(v).map(message => key === 'non_field_errors' ? message : key + ' · ' + message))
  return [String(value)]
}

export function EntryForm({ action, choices, close, saved }: {
  action: Action; choices: Choices; close: () => void; saved: () => void
}) {
  const [lines, setLines] = useState([0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const entries = [...data.entries()].filter(([, value]) => value !== '')
    const body: Record<string, unknown> = Object.fromEntries(entries.filter(([key]) => !key.includes('.')))
    if (action === 'invoice') body.lines = lines.map(id => Object.fromEntries(entries
      .filter(([key]) => key.startsWith(id + '.')).map(([key, value]) => [key.split('.')[1], value])))
    if (action === 'fuel') body.is_full_tank = data.has('is_full_tank')
    setBusy(true)
    setError('')
    try {
      await apiRequest('fleet-entries/' + action + '/', { method: 'POST', body })
      saved()
    } catch (reason) {
      setError(reason instanceof ApiError ? messages(reason.fields).join(' · ') || reason.message : 'Enregistrement impossible.')
      setBusy(false)
    }
  }
  return <form className="erp-panel" onSubmit={submit}>
    <h2>{forms[action]}</h2>
    {action === 'invoice' && <p>La facture sera validée. Réceptionnez les articles à leur arrivée. Excluez les dépenses déjà saisies en atelier.</p>}
    {['oil', 'repair'].includes(action) && <p>Intervention terminée. Saisissez le coût complet une seule fois.</p>}
    {['install', 'remove'].includes(action) && <p>Le montage et le démontage suivent le kilométrage. Enregistrez les frais une seule fois en réparation ou en achat direct.</p>}
    {action === 'withdrawal' && <p>La sortie réduit la quantité disponible sans calculer de coût de consommation.</p>}
    <fieldset disabled={busy}>
      <div className="cost-line">{fields[action].map(field => <Control key={field[0]} field={field} options={choices} />)}</div>
      {action === 'invoice' && <>
        {lines.map(id => <InvoiceLine key={id} id={id} choices={choices}
          remove={lines.length > 1 ? () => setLines(lines.filter(n => n !== id)) : undefined} />)}
        <button type="button" className="erp-btn" onClick={() => setLines([...lines, Math.max(...lines) + 1])}>Ajouter une ligne</button>
      </>}
      {error && <p className="erp-failure" role="alert">{error}</p>}
      <div className="erp-buttons"><button className="erp-btn blue">{busy ? 'Enregistrement…' :
        action === 'invoice' ? 'Valider la facture' : 'Enregistrer'}</button>
        <button type="button" className="erp-btn" onClick={close}>Annuler</button></div>
    </fieldset>
  </form>
}

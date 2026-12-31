import { useState } from 'react'
import { useResource } from '../logistics/logistics.api'
import { localInput, type Item, type Write } from './types'

const resources = { driver: 'Chauffeur', vehicle: 'Camion', trailer: 'Remorque' }
type Kind = keyof typeof resources
type Entry = { id: number; label: string; reason: string | null; phone?: string }
type Pool = { total: number; available: number; maintenance: number; entries: Entry[] }
type Availability = Record<Kind, Pool>
const kinds = Object.keys(resources) as Kind[]
const empty = { driver: '', vehicle: '', trailer: '' }

function display(entry: Entry) {
  return entry.label + (entry.phone ? ' · ' + entry.phone : '')
}

function Resource({ kind, pool, only, assign, value, choose }: {
  kind: Kind; pool: Pool; only: boolean; assign: boolean; value: string; choose: (id: string) => void
}) {
  const [text, search] = useState('')
  const query = text.trim().toLocaleLowerCase('fr').replaceAll(' ', '')
  const entries = pool.entries.filter(row => (!only || !row.reason) &&
    display(row).toLocaleLowerCase('fr').replaceAll(' ', '').includes(query))
  return <div className="dispatch-pool">
    <h3>{resources[kind]}s <b>{pool.available} / {pool.total}</b></h3>
    <p>{pool.total - pool.available - pool.maintenance} occupé(s){kind !== 'driver' && ' · ' + pool.maintenance + ' en maintenance'}</p>
    <input aria-label={'Filtrer · ' + resources[kind]} type="search"
      placeholder={kind === 'driver' ? 'Nom ou téléphone' : 'Immatriculation'} value={text}
      onChange={event => { search(event.target.value); choose('') }} />
    {assign ? <select name={kind} required aria-label={resources[kind]} value={value}
      onChange={event => choose(event.target.value)}>
      <option value="">Sélectionner</option>
      {entries.map(row => <option key={row.id} value={row.id} disabled={!!row.reason}>
        {display(row)}{kind === 'driver' && ' · N° ' + row.id}{row.reason && ' · ' + row.reason}
      </option>)}
    </select> : <ul>{entries.map(row => <li key={row.id}>
      {display(row)}<small className={row.reason ? 'soon' : 'safe'}>{row.reason || 'Disponible'}</small>
    </li>)}</ul>}
    {!entries.length && <p>Aucune ressource dans cette sélection.</p>}
  </div>
}

export function Resources({ item, write, version }: { item?: Item; write: Write; version: number }) {
  const [start, setStart] = useState(() => item ? localInput(new Date(Math.ceil(Date.parse(item.current.start) / 60000) * 60000)) : localInput())
  const [end, setEnd] = useState(() => item ? '' : localInput(new Date(Date.now() + 3600000)))
  const [only, filter] = useState(true)
  const [selection, select] = useState(empty)
  function setWindow(from: string, to: string) {
    setStart(from)
    setEnd(to)
    select(empty)
  }
  const path = start && end && end > start ? 'dispatch/availability/?' + new URLSearchParams({ start, end }) : ''
  const { data, error } = useResource<Availability>(path, version, false)
  const choices = kinds.map(key => data?.[key].entries.find(row => !row.reason && String(row.id) === selection[key]))
  const ready = choices.every(Boolean)
  return <form className="erp-panel dispatch-form" onSubmit={event => {
    event.preventDefault()
    if (!item || !ready) return
    write(item, 'assign', { operation_id: item.current.id, start, end, driver: Number(selection.driver),
      vehicle: Number(selection.vehicle), trailer: Number(selection.trailer) }, 'Affectation enregistrée.')
  }}>
    <h2>{item ? 'Choisir le chauffeur, le camion et la remorque' : 'Disponibilité des ressources'}</h2>
    {item?.grouped && <p>Cette affectation s’applique aux deux conteneurs du voyage {item.load}.</p>}
    {item && <p className="dispatch-hint">1 · Vérifiez le début et choisissez une durée ou saisissez la fin.
      Les trois listes apparaissent dès que le créneau est complet.</p>}
    <div className="dispatch-fields">
      <label>Début prévu (Tunis)<input type="datetime-local" required value={start} onChange={e => setWindow(e.target.value, end)} /></label>
      <label>Fin prévue (Tunis)<input type="datetime-local" required value={end} onChange={e => setWindow(start, e.target.value)} /></label>
    </div>
    {item && <div className="erp-buttons">Durée du voyage
      {[2, 4, 8].map(hours => <button className="erp-btn" type="button" key={hours} disabled={!start}
        onClick={() => setWindow(start, localInput(new Date(Date.parse(start + '+01:00') + hours * 3600000)))}>
        {hours} h</button>)}
    </div>}
    {item && data && <p>2 · Sélectionnez les trois ressources. Décochez le filtre pour voir les indisponibilités.</p>}
    {data && <label className="dispatch-check"><input type="checkbox" checked={only} onChange={e => filter(e.target.checked)} />
      Afficher uniquement les disponibles</label>}
    {start && end && end <= start && <p role="alert">La fin doit suivre le début.</p>}
    {error ? <p role="alert">{error}</p> : data ? <div className="dispatch-fields" key={path}>
      {kinds.map(kind =>
        <Resource key={kind} kind={kind} pool={data[kind]} only={only} assign={!!item} value={selection[kind]}
          choose={value => select(previous => ({ ...previous, [kind]: value }))} />)}
    </div> : path && <p role="status">Vérification des disponibilités…</p>}
    {item && data && <div className="dispatch-assignment" aria-live="polite">
      <b>3 · Vérifiez l’affectation de {item.container_number}{item.grouped && ' et du conteneur groupé'}</b>
      {choices.map((entry, index) => <p key={kinds[index]}>{resources[kinds[index]]} · {entry ? display(entry) : 'À choisir'}</p>)}
    </div>}
    {item && data && <button className="erp-btn blue" disabled={!ready}>Confirmer l’affectation</button>}
  </form>
}

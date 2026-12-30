import { useState } from 'react'
import { useResource } from '../logistics/logistics.api'
import { localInput, type Item, type Write } from './types'

const resources = { driver: 'Chauffeur', vehicle: 'Camion', trailer: 'Remorque' }
type Kind = keyof typeof resources
type Pool = { total: number; available: number; maintenance: number; entries: { id: number; label: string; reason: string | null }[] }
type Availability = Record<Kind, Pool>

function Resource({ kind, pool, only, assign }: { kind: Kind; pool: Pool; only: boolean; assign: boolean }) {
  const entries = pool.entries.filter(row => !only || !row.reason)
  return <div className="dispatch-pool">
    <h3>{resources[kind]}s <b>{pool.available} / {pool.total}</b></h3>
    <p>{pool.total - pool.available - pool.maintenance} occupé(s){kind !== 'driver' && ' · ' + pool.maintenance + ' en maintenance'}</p>
    {assign ? <select name={kind} required aria-label={resources[kind]} defaultValue="">
      <option value="">Sélectionner</option>
      {entries.map(row => <option key={row.id} value={row.id} disabled={!!row.reason}>
        {row.label}{row.reason && ' · ' + row.reason}
      </option>)}
    </select> : <ul>{entries.map(row => <li key={row.id}>
      {row.label}<small>{row.reason || 'Disponible'}</small>
    </li>)}</ul>}
    {!entries.length && <p>Aucune ressource dans cette sélection.</p>}
  </div>
}

export function Resources({ item, write, version }: { item?: Item; write: Write; version: number }) {
  const [start, setStart] = useState(() => item ? localInput(new Date(Math.ceil(Date.parse(item.current.start) / 60000) * 60000)) : localInput())
  const [end, setEnd] = useState(() => item ? '' : localInput(new Date(Date.now() + 3600000)))
  const [only, filter] = useState(true)
  const path = start && end && end > start ? 'dispatch/availability/?' + new URLSearchParams({ start, end }) : ''
  const { data, error } = useResource<Availability>(path, version, false)
  return <form className="erp-panel dispatch-form" onSubmit={event => {
    event.preventDefault()
    if (!item || !data) return
    const values = new FormData(event.currentTarget)
    write(item, 'assign', { operation_id: item.current.id, start, end, driver: Number(values.get('driver')),
      vehicle: Number(values.get('vehicle')), trailer: Number(values.get('trailer')) }, 'Affectation enregistrée.')
  }}>
    <h2>{item ? 'Affecter les ressources' : 'Disponibilité des ressources'}</h2>
    {item?.grouped && <p>Cette affectation s’applique aux deux conteneurs du voyage {item.load}.</p>}
    <div className="dispatch-fields">
      <label>Début prévu (Tunis)<input type="datetime-local" required value={start} onChange={e => setStart(e.target.value)} /></label>
      <label>Fin prévue (Tunis)<input type="datetime-local" required value={end} onChange={e => setEnd(e.target.value)} /></label>
    </div>
    <label className="dispatch-check"><input type="checkbox" checked={only} onChange={e => filter(e.target.checked)} />
      Afficher uniquement les disponibles</label>
    {start && end && end <= start && <p role="alert">La fin doit suivre le début.</p>}
    {error ? <p role="alert">{error}</p> : data ? <div className="dispatch-fields" key={path}>
      {(Object.keys(resources) as Kind[]).map(kind =>
        <Resource key={kind} kind={kind} pool={data[kind]} only={only} assign={!!item} />)}
    </div> : path && <p role="status">Vérification des disponibilités…</p>}
    {item && <button className="erp-btn blue" disabled={!data}>Confirmer l’affectation</button>}
  </form>
}

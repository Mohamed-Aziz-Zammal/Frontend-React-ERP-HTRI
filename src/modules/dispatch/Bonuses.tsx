import { useState } from 'react'
import { date, useResource } from '../logistics/logistics.api'
import { localInput, type Item, type Write } from './types'

type Report = {
  start: string; end: string; total: string
  drivers: { id: number; driver: string; count: number; total: string
    entries: { id: number; date: string; bt: string; container: string; reason: string; amount: string }[] }[]
}

function newRequestId() {
  // Some intranet browsers expose getRandomValues but not randomUUID.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

export function BonusForm({ item, write }: { item: Item; write: Write }) {
  const [key] = useState(newRequestId)
  const trips = [item.current, item.previous].filter(trip => trip?.driver)
  if (!trips.length) return null
  return <details className="erp-panel">
    <summary>Ajouter une prime chauffeur</summary>
    <form className="dispatch-form" onSubmit={event => {
      event.preventDefault()
      const values = new FormData(event.currentTarget)
      write(item, 'bonus', { operation_id: Number(values.get('trip')), amount: String(values.get('amount')).replace(',', '.'),
        date: values.get('date'), reason: values.get('reason'), request_id: key }, 'Prime enregistrée.')
    }}>
      <div className="dispatch-fields">
        <label>Voyage et chauffeur<select name="trip" required>
          {trips.map(trip => trip && <option key={trip.id} value={trip.id}>{trip.bt} · {trip.driver}</option>)}
        </select></label>
        <label>Date de la prime<input name="date" type="date" required defaultValue={localInput().slice(0, 10)} /></label>
        <label>Montant (TND)<input name="amount" inputMode="decimal" required pattern="[0-9]+([.,][0-9]{1,3})?" placeholder="0,000" /></label>
        <label>Motif<input name="reason" required maxLength={200} placeholder="Découché, distance supplémentaire…" /></label>
      </div>
      <button className="erp-btn blue">Enregistrer la prime</button>
    </form>
  </details>
}

export function Bonuses({ version }: { version: number }) {
  const [day, select] = useState(() => localInput().slice(0, 10))
  const { data, error } = useResource<Report>(day ? 'dispatch/weekly/?day=' + day : '', version, false)
  return <section className="erp-panel dispatch-form">
    <div className="dispatch-line">
      <div><h2>Primes par chauffeur</h2><p>Du lundi au dimanche · Sélectionnez un jour de la semaine.</p></div>
      <label>Semaine du<input type="date" value={day} onChange={e => select(e.target.value)} /></label>
    </div>
    {error ? <p role="alert">{error}</p> : data ? <>
      <div className="dispatch-total"><span>{date(data.start)} – {date(data.end)}</span><strong>{data.total} TND</strong></div>
      {!data.drivers.length && <p>Aucune prime cette semaine.</p>}
      {data.drivers.map(driver => <details key={driver.id}>
        <summary>{driver.driver} · {driver.count} prime(s) · {driver.total} TND</summary>
        {driver.entries.map(entry => <div className="dispatch-line" key={entry.id}>
          <span>{date(entry.date)} · {entry.bt} · {entry.container}</span>
          <span>{entry.reason}</span><b>{entry.amount} TND</b>
        </div>)}
      </details>)}
    </> : day && <p role="status">Chargement…</p>}
  </section>
}

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, CalendarDays, RefreshCw } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { ApiError } from '../../api/errors'
import { format } from '../../features/dashboard/data'
import { explain, useResource, useSearchTerm, type Page } from '../logistics/logistics.api'
import { Pager } from '../logistics/Pager'
import './coordination.css'

type Booking = {
  id: number; dossier_reference: string; booking_reference: string; customer: string; phone: string
  location: string; vessel: string; vessel_at: string; container_type: string
  total: number; remaining: number; scheduled: number
}
type Trip = {
  id: number; bt_number: string; container_number: string; customer_requested_at: string
  destination: string; customer: string; booking_reference: string; status: string
}
type Detail = Booking & { trips: Trip[] }

function Header({ title, refresh, busy }: { title: string; refresh: () => void; busy?: boolean }) {
  return <div className="erp-heading">
    <div><div className="erp-overline">Transport · Export</div><h1>{title}</h1></div>
    <button type="button" className="erp-btn" disabled={busy} onClick={refresh}><RefreshCw />Actualiser</button>
  </div>
}

function Trips({ trips, edit }: { trips: Trip[]; edit?: (trip: Trip) => void }) {
  if (!trips.length) return <p className="erp-empty">Aucun voyage planifié.</p>
  return <div className="erp-table" tabIndex={0} role="region" aria-label="Voyages export">
    <table><thead><tr><th>Rendez-vous client</th><th>Conteneur</th>
      {!edit && <><th>Client et booking</th><th>Destination</th></>}
      <th>Bon de transport</th>{edit && <th>Action</th>}</tr></thead>
      <tbody>{trips.map(trip => <tr key={trip.id}>
        <td data-label="Rendez-vous client">{format(trip.customer_requested_at, true)}</td>
        <td data-label="Conteneur"><b>{trip.container_number}</b></td>
        {!edit && <><td data-label="Client et booking">{trip.customer} · {trip.booking_reference}</td>
          <td data-label="Destination">{trip.destination}</td></>}
        <td data-label="Bon de transport">{trip.bt_number}</td>
        {edit && <td data-label="Action">{trip.status === 'PLANNED' &&
          <button type="button" className="erp-btn" onClick={() => edit(trip)}>Modifier le rendez-vous</button>}</td>}
      </tr>)}</tbody>
    </table>
  </div>
}

export function PlanningPage() {
  const [page, go] = useState(1)
  const [version, refresh] = useState(0)
  const { data, error } = useResource<Page<Trip>>('export-planning/?page=' + page, version)
  return <div className="coord">
    <Header title="Programme export" refresh={() => refresh(version + 1)} />
    <section className="erp-panel">
      <h2>Voyages à planifier {data && <span className="erp-tag">{data.count}</span>}</h2>
      <p>Par ordre de rendez-vous chez le client · Heure de Tunis</p>
      {error ? <p role="alert">{error}</p> : !data ? <p role="status">Chargement…</p> : <>
        <Trips trips={data.results} />
        {data.count > 25 && <Pager page={page} go={go} count={data.count} />}
      </>}
    </section>
  </div>
}

function AppointmentForm({ booking, saved, busy, setBusy }: {
  booking: Detail; saved: (detail: Detail) => void; busy: boolean; setBusy: (value: boolean) => void
}) {
  const [numbers, setNumbers] = useState('')
  const [date, setDate] = useState('')
  const [editing, edit] = useState<Trip>()
  const [error, report] = useState('')
  const [notice, notify] = useState('')
  const request = useRef<AbortController | null>(null)
  const dateField = useRef<HTMLInputElement>(null)
  useEffect(() => () => request.current?.abort(), [])

  function reset() {
    edit(undefined)
    setNumbers('')
    setDate('')
    report('')
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (request.current) return
    const values = numbers.split(/[,;\n]/).map(value => value.trim()).filter(Boolean)
    notify('')
    report('')
    if (!values.length) return report('Indiquez au moins un numéro de conteneur.')
    if (!editing && values.length > booking.remaining) return report('La quantité restante est insuffisante.')
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    try {
      const result = await apiRequest<Detail>('export-bookings/' + booking.id + '/appointments/', {
        method: 'POST', signal: controller.signal,
        body: { container_numbers: values, requested_at: date, original_at: editing?.customer_requested_at },
      })
      if (controller.signal.aborted) return
      if (result?.id !== booking.id || !Array.isArray(result.trips)) throw new Error()
      saved(result)
      notify(editing ? 'Rendez-vous mis à jour. Le numéro de BT est conservé.' : 'Rendez-vous enregistrés dans le programme export.')
      reset()
    } catch (reason) {
      if (!controller.signal.aborted) report(reason instanceof ApiError && reason.status === 400
        ? Object.values(reason.fields).flat(3).join(' ') || 'Vérifiez les données saisies.' : explain(reason, true))
    } finally {
      request.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return <fieldset disabled={busy} className="coord-work">
    {(booking.remaining > 0 || editing) && <form className="erp-panel" onSubmit={submit}>
      <h2>{editing ? 'Modifier le rendez-vous · ' + editing.bt_number : 'Nouveau rendez-vous'}</h2>
      <p>Regroupez les conteneurs attendus à la même date et à la même heure.</p>
      <div className="coord-fields">
        <label>Numéros des conteneurs<textarea required rows={3} readOnly={!!editing} value={numbers}
          placeholder="Un numéro par ligne ou séparé par une virgule" onChange={e => setNumbers(e.target.value)} /></label>
        <label>Arrivée chez le client (Tunis)<input required type="datetime-local" ref={dateField}
          value={date} onChange={e => setDate(e.target.value)} /></label>
      </div>
      {error && <p className="erp-failure" role="alert">{error}</p>}
      <div className="erp-buttons">
        {editing && <button type="button" className="erp-btn" onClick={reset}>Annuler</button>}
        <button className="erp-btn blue" type="submit"><CalendarDays />
          {busy ? 'Enregistrement…' : editing ? 'Enregistrer le rendez-vous' : 'Enregistrer et générer les voyages'}</button>
      </div>
    </form>}
    {notice && <p role="status" className="coord-notice">{notice}</p>}
    <section className="erp-panel"><h2>Rendez-vous et voyages</h2>
      <Trips trips={booking.trips} edit={trip => {
        edit(trip)
        report('')
        notify('')
        setNumbers(trip.container_number)
        // Django serializes appointments in Africa/Tunis.
        setDate(trip.customer_requested_at.slice(0, 16))
        requestAnimationFrame(() => dateField.current?.focus())
      }} />
    </section>
  </fieldset>
}

function BookingDetail({ id, back }: { id: number; back: () => void }) {
  const [version, reload] = useState(0)
  const [busy, setBusy] = useState(false)
  const [updated, save] = useState<Detail>()
  const { data, error } = useResource<Detail>('export-bookings/' + id + '/', version)
  const booking = updated ?? data
  return <div className="coord">
    <Header title="Coordination export" busy={busy} refresh={() => { save(undefined); reload(version + 1) }} />
    <button className="erp-btn" disabled={busy} onClick={back}><ArrowLeft />Tous les dossiers</button>
    {error ? <p role="alert">{error}</p> : !booking ? <p role="status">Chargement…</p> : <>
      <section className="erp-panel">
        <h2>{booking.customer} · {booking.booking_reference}</h2>
        <p>{booking.dossier_reference} · {booking.phone} · {booking.location}</p>
        <p>Navire {booking.vessel} · {format(booking.vessel_at, true)} · {booking.container_type}</p>
        <div className="coord-counts">
          <div>Total <b>{booking.total}</b></div><div>Planifiés <b>{booking.scheduled}</b></div>
          <div>Reste à planifier <b>{booking.remaining}</b></div>
        </div>
      </section>
      <AppointmentForm booking={booking} saved={save} busy={busy} setBusy={setBusy} />
    </>}
  </div>
}

export function CoordinationPage() {
  const [page, go] = useState(1)
  const [text, search] = useState('')
  const [selected, select] = useState<number>()
  const [version, refresh] = useState(0)
  const query = useSearchTerm(text)
  const path = selected || query === null ? '' : 'export-bookings/?page=' + page + '&search=' + encodeURIComponent(query)
  const { data, error } = useResource<Page<Booking>>(path, version)
  if (selected) return <BookingDetail id={selected} back={() => { select(undefined); refresh(version + 1) }} />
  return <div className="coord">
    <Header title="Coordination export" refresh={() => refresh(version + 1)} />
    <section className="erp-panel">
      <h2>Dossiers export {data && <span className="erp-tag">{data.count}</span>}</h2>
      <input type="search" placeholder="Client, dossier ou booking" aria-label="Rechercher un dossier export"
        maxLength={254} value={text} onChange={e => { search(e.target.value); go(1) }} />
      {error ? <p role="alert">{error}</p> : !data ? <p role="status">Chargement…</p> : <>
        {!data.count && <p className="erp-empty">Aucun dossier export trouvé.</p>}
        {data.results.map(row => <button className="coord-row" key={row.id} onClick={() => select(row.id)}>
          <span><b>{row.customer}</b>{row.dossier_reference} · {row.booking_reference}</span>
          <span><b>{row.location}</b>{row.phone}</span>
          <span><b>{row.vessel}</b>{format(row.vessel_at, true)}</span>
          <span><b>{row.scheduled} / {row.total} planifiés</b>{row.remaining ? row.remaining + ' à planifier' : 'Planning complet'}</span>
        </button>)}
        {data.count > 25 && <Pager page={page} go={go} count={data.count} />}
      </>}
    </section>
  </div>
}

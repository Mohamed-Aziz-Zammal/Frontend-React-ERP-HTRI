import { useEffect, useRef, useState } from 'react'
import { Archive, RotateCcw, UserPlus } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { explain, pageSize, useResource, useSearchTerm, type Page } from '../logistics/logistics.api'
import { Pager } from '../logistics/Pager'

type Driver = { id: number; full_name: string; phone: string; is_active: boolean; reserved: boolean }

export function Drivers({ version }: { version: number }) {
  const [archived, setArchived] = useState(false)
  const [text, search] = useState('')
  const term = useSearchTerm(text)
  const [page, go] = useState(1)
  const [revision, reload] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, notify] = useState('')
  const [failure, report] = useState('')
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  const path = 'dispatch-drivers/'
  const params = new URLSearchParams({ page: String(page), archived: archived ? '1' : '0', search: term ?? '' })
  const { data, error } = useResource<Page<Driver>>(term === null ? '' : path + '?' + params, revision + version)

  function switchList(next: boolean) {
    setArchived(next)
    search('')
    go(1)
    report('')
    notify('')
  }

  async function save(driver?: Driver, form?: HTMLFormElement) {
    if (pending.current) return
    if (driver?.is_active && !window.confirm('Archiver ' + driver.full_name +
      ' ? Le chauffeur disparaîtra des affectations. Ses voyages et ses primes seront conservés.')) return
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    notify('')
    report('')
    const values = form && new FormData(form)
    const route = driver ? driver.id + (driver.is_active ? '/archive/' : '/reactivate/') : ''
    try {
      const result = await apiRequest<{ id: number; full_name: string } | undefined>(path + route, {
        method: 'POST', signal: controller.signal,
        body: values ? { full_name: String(values.get('full_name')).trim(), phone: String(values.get('phone')).trim() } : {},
      })
      if (controller.signal.aborted) return
      if (driver) {
        notify(driver.full_name + (driver.is_active ? ' · Chauffeur archivé.' : ' · Chauffeur réactivé.'))
        if (data?.results.length === 1 && page > 1) go(page - 1)
      } else {
        if (!result?.id) throw new Error()
        form?.reset()
        switchList(false)
        search(result.full_name)
        notify(result.full_name + ' · Chauffeur ajouté. Vous pouvez maintenant le sélectionner pour un voyage.')
      }
      reload(n => n + 1)
    } catch (reason) {
      if (!controller.signal.aborted) report(explain(reason, true))
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return <fieldset className="dispatch-form erp-panel" disabled={busy}>
    <h2>Gestion des chauffeurs</h2>
    <form className="dispatch-fields driver-create" onSubmit={event => {
      event.preventDefault()
      void save(undefined, event.currentTarget)
    }}>
      <label>Nom et prénom *<input required pattern=".*\S.*" maxLength={200} name="full_name" /></label>
      <label>Téléphone (facultatif)<input type="tel" maxLength={30} name="phone" /></label>
      <button className="erp-btn blue"><UserPlus />Ajouter un chauffeur</button>
    </form>
    {notice && <p role="status" className="dispatch-notice">{notice}</p>}
    {(failure || error) && <p role="alert">{failure || error}</p>}
    <div className="dispatch-line">
      <div className="dispatch-tabs">
        <button aria-pressed={!archived} onClick={() => switchList(false)}>Actifs</button>
        <button aria-pressed={archived} onClick={() => switchList(true)}>Archivés</button>
      </div>
      <input type="search" aria-label="Rechercher un chauffeur" placeholder="Nom ou téléphone" maxLength={200}
        value={text} onChange={e => { search(e.target.value); go(1) }} />
    </div>
    <p>L’archivage conserve les voyages et les primes. Réactivez une fiche existante en cas de retour.</p>
    {!data && !error && <p role="status">Chargement des chauffeurs…</p>}
    {data?.count === 0 && <p>Aucun chauffeur dans cette sélection.</p>}
    <div>{data?.results.map(driver => <div key={driver.id} className="dispatch-line">
      <div><b>{driver.full_name}</b><small>N° {driver.id} · {driver.phone || 'Téléphone non renseigné'}</small></div>
      {driver.reserved && <span className="trip-stage" data-tone="gold">Voyage affecté ou en cours</span>}
      <button className="erp-btn" disabled={driver.is_active && driver.reserved} onClick={() => void save(driver)}>
        {driver.is_active ? <><Archive />Archiver</> : <><RotateCcw />Réactiver</>}
      </button>
    </div>)}</div>
    {data && data.count > pageSize && <Pager page={page} count={data.count} go={go} />}
  </fieldset>
}

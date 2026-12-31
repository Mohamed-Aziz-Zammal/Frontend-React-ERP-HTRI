import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Plus, RefreshCw } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { EntryForm } from './EntryForm'
import { actions, currentMonth, day, forms, labels, sections, type Action, type Report, type Section } from './fleet'
import './fleet.css'

function Table({ title, columns, rows }: { title: string; columns: string[]; rows: ReactNode[][] }) {
  return <section className="erp-panel">
    <h2>{title} <span className="erp-tag">{rows.length}</span></h2>
    {!rows.length ? <p className="erp-empty">Aucune donnée à afficher.</p> :
      <div className="erp-table"><table><thead><tr>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={index}>{row.map((value, i) =>
          <td key={columns[i]} data-label={columns[i]}>{value ?? '—'}</td>)}</tr>)}</tbody>
      </table></div>}
  </section>
}

const oilLabels: Record<string, string> = {
  NO_HISTORY: 'Sans historique', OVERDUE: 'En retard', DUE: 'À faire', WARNING: 'À prévoir', NORMAL: 'À jour',
}

function Records({ data, section }: { data: Report; section: Section }) {
  const [key, select] = useState('')
  const [query, search] = useState('')
  const [kind, filter] = useState('')
  const inventory = section === '/inventory'
  const overview = section === '/fleet'
  const workshop = section === '/maintenance'
  const allowed = overview ? ['fuel', 'road', 'maintenance', 'direct', 'stock']
    : inventory ? ['direct', 'stock'] : workshop ? ['maintenance'] : ['fuel', 'road']
  const equipment = new Map(data.vehicles.map(v => [v.key, v.label]))
  const selected = equipment.get(key)
  const truckFilter = <select aria-label="Équipement" value={key} onChange={e => select(e.target.value)}>
    <option value="">Tous les équipements</option>
    {data.vehicles.map(v => <option key={v.key} value={v.key}>{v.label}</option>)}
  </select>
  const match = (text: string) => text.toLowerCase().includes(query.trim().toLowerCase())
  const ledger = data.ledger.filter(r => allowed.includes(r.kind) && (!key || r.key === key) && (!kind || kind === r.kind))
  return <>
    {!inventory && <div className="cost-tools"><strong>Filtrer les tableaux</strong>{truckFilter}</div>}
    {overview && <Table title="Coûts par équipement · TND" columns={['Équipement', 'Gasoil', 'Route', 'Atelier', 'Direct', 'Total']}
      rows={data.vehicles.filter(v => !key || key === v.key).map(v =>
        [v.label, v.fuel, v.road, v.maintenance, v.direct, <strong key="total">{v.total}</strong>])} />}
    {inventory && <>
      <label>Recherche dans le stock actuel<input type="search" value={query} placeholder="Référence, pièce, catégorie"
        onChange={e => search(e.target.value)} /></label>
      <Table title="Stock actuel" columns={['Article', 'Catégorie', 'Disponible', 'Unité']}
        rows={data.stock.filter(s => match(s.name + ' ' + s.category)).map(s => [s.name, s.category,
          <strong key="quantity" className={s.quantity === '0.000' ? 'attention' : ''}>{s.quantity}</strong>, s.unit])} />
      <Table title="En attente de réception · toutes dates" columns={['Facture et article', 'Solde', 'Unité']}
        rows={data.deliveries.map(d => [d.label, d.remaining, d.unit])} />
      <Table title="Mouvements enregistrés ce mois" columns={['Date', 'Article', 'Mouvement', 'Quantité', 'Motif']}
        rows={data.moves.map(m => [day(m.day), m.name, m.kind, m.quantity, m.notes])} />
    </>}
    {!inventory && !overview && <Table title="État actuel du parc" columns={['Camion', 'Compteur', 'Droit de passage',
      'Valide au', 'Vidange (km)', 'Prochaine (km)', 'Reste (km)', 'État']}
      rows={data.alerts.filter(a => !selected || a.vehicle === selected).map(a => [a.vehicle, a.km, a.road, day(a.until), a.last, a.due, a.remaining,
        <strong key="oil" className={['OVERDUE', 'DUE', 'WARNING'].includes(a.status) ? 'attention' : ''}>{oilLabels[a.status]}</strong>])} />}
    {workshop && <Table title="Pneus montés actuellement" columns={['Camion', 'Pneu', 'Position', 'Km du montage', 'Limite (km)']}
      rows={data.tires.filter(t => !selected || t.vehicle === selected).map(t => [t.vehicle, t.code, t.position, t.used, t.limit])} />}
    {workshop && <Table title="Historique des pneus du mois" columns={['Date', 'Camion', 'Pneu', 'Position', 'Opération', 'Compteur', 'Motif']}
      rows={data.tire_events.filter(t => !selected || t.vehicle === selected).map(t =>
        [day(t.day), t.vehicle, t.code, t.position, t.action, t.km, t.reason])} />}
    <div className="cost-tools">
      <strong>Journal du mois</strong>
      {inventory && truckFilter}
      <select aria-label="Nature de dépense" value={kind} onChange={e => filter(e.target.value)}>
        <option value="">Toutes les dépenses</option>
        {Object.entries(labels).filter(([k]) => allowed.includes(k)).map(([k, name]) => <option key={k} value={k}>{name}</option>)}
      </select>
    </div>
    <Table title="Détail des dépenses" columns={['Date', 'Équipement', 'Nature', 'Détail', 'Montant (TND)']}
      rows={ledger.map(r => [day(r.day), equipment.get(r.key) ?? 'Stock', labels[r.kind], r.label, r.amount])} />
  </>
}

export function FleetPage({ section = '/fleet', title }: { section?: Section; title?: string }) {
  const [month, choose] = useState(currentMonth)
  const [version, refresh] = useState(0)
  const [data, setData] = useState<Report>()
  const [error, setError] = useState('')
  const [message, notify] = useState('')
  const [action, open] = useState<Action>()
  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    async function load() {
      try {
        const result = await apiRequest<Report>('fleet-costs/?month=' + encodeURIComponent(month), { signal })
        if (!result?.totals || !result.choices || !Array.isArray(result.ledger)) throw new Error('Rapport incomplet.')
        if (!signal.aborted) setData(result)
      } catch (e) {
        if (!signal.aborted) setError(e instanceof Error ? e.message : 'Rapport indisponible.')
      }
    }
    if (month) void load()
    return () => controller.abort()
  }, [month, version])

  function reload(text = '') {
    notify(text)
    setError('')
    setData(undefined)
    open(undefined)
    refresh(n => n + 1)
  }
  return <div className="costs">
    <div className="erp-heading">
      <div><div className="erp-overline">Gestion de flotte · TND</div><h1>{title ?? sections[section]}</h1></div>
      <div className="cost-tools">
        <input type="month" aria-label="Mois du rapport" value={month} disabled={!!action}
          onChange={e => { choose(e.target.value); reload() }} />
        <button className="erp-btn" disabled={!!action} onClick={() => reload()}><RefreshCw size={15} />Actualiser</button>
      </div>
    </div>
    <nav aria-label="Gestion des coûts">{Object.entries(sections).map(([path, name]) =>
      <Link key={path} to={path} aria-current={path === section ? 'page' : undefined}>{name}</Link>)}</nav>
    {message && <p role="status" className="cost-success">{message}</p>}
    {error && <p role="alert" className="erp-failure">{error}</p>}
    {!data && !error && <p role="status">{month ? 'Chargement des coûts…' : 'Sélectionnez un mois.'}</p>}
    {data && <>
      <div className="cost-cards">{(['total', 'fuel', 'road', 'maintenance', 'direct', 'stock'] as const).map(k =>
        <div className={'erp-panel ' + k} key={k}><span>{labels[k]}</span><strong>{data.totals[k]}</strong>
          {k === 'stock' && <small>Hors total</small>}</div>)}</div>
      <p className="cost-note">Total du parc · Gasoil, droits payés, interventions terminées et achats directs indépendants.</p>
      {action ? <EntryForm action={action} choices={data.choices} close={() => open(undefined)}
        saved={() => reload(forms[action] + ' · Enregistrement effectué.')} /> :
        <div className="cost-tools">{actions[section].map((a, i) =>
          <button key={a} className={'erp-btn' + (i === 0 ? ' blue' : '')} onClick={() => { notify(''); open(a) }}>
            <Plus size={14} />{forms[a]}</button>)}</div>}
      <Records data={data} section={section} />
    </>}
  </div>
}

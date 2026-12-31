import { useState } from 'react'
import { Link } from 'react-router'
import { BookOpen, CalendarClock, CheckCircle2, ParkingSquare, RefreshCw, Route, Truck } from 'lucide-react'
import { format } from '../../features/dashboard/data'
import { Pager } from '../logistics/Pager'
import { pageSize, useResource, useSearchTerm, type Page } from '../logistics/logistics.api'
import { StageBadge } from './StageBadge'
import './planning.css'
import './planner-dashboard.css'

const tabs = {
  active: ['Voyages en cours', Route, 'Aucun voyage en cours. Vérifiez les voyages à valider dans le programme.'],
  finished: ['Voyages terminés', CheckCircle2, 'Aucun voyage terminé pour cette sélection.'],
  park: ['Au parc HTRI', ParkingSquare, 'Aucun conteneur présent. Consultez les arrivées en route ou les passages prévus.'],
  incoming: ['En route vers le parc', Truck, 'Aucun conteneur en route vers le parc.'],
  planned: ['Passage prévu', CalendarClock, 'Aucun autre passage prévu par le parc.'],
} as const
type Tab = keyof typeof tabs
type Container = {
  id: number; container_number: string; container_type: string; customer: string; booking_reference: string
  flow: 'EXPORT' | 'IMPORT'; destination: string; bt_number: string; stage: string; label: string
  route: 'PARK' | 'DIRECT'; driver: string | null; ended_at: string | null; appointment: string
  parked_at: string | null; exit_at: string | null; vessel_at: string
}
type Journey = { id: number; load: number; priority: number; items: Container[] }
type Board = Page<Journey> & { counts: Record<Tab, number> }

function Guide() {
  return <details className="erp-panel planner-guide">
    <summary><BookOpen size={18} />Guide de première utilisation</summary>
    <ol>
      <li><b>Préparer.</b> Ouvrez « Programme des voyages » puis « À préparer ». Retrouvez le booking, vérifiez le client,
        le rendez-vous et le navire. Les exports apparaissent après la saisie des numéros et rendez-vous. Les imports arrivent directement.</li>
      <li><b>Choisir le trajet.</b> Cochez un conteneur ou deux de 20 pieds du même flux avec des horaires compatibles.
        La priorité 1 passe en premier. Choisissez « Direct » ou « Via parc HTRI », puis « Préparer le voyage » ou « Grouper les deux conteneurs ».</li>
      <li><b>Valider.</b> Dans « À valider », utilisez « Reclasser » pour changer la priorité. Pour un groupage,
        cliquez sur « Valider ce conteneur » puis « Valider et envoyer à Ali ». Une seule validation par conteneur suffit pour tout le trajet.</li>
      <li><b>Suivre.</b> Vérifiez « Envoyés à Ali », puis revenez au tableau de bord. Ali affecte les ressources et confirme
        chaque étape. Cliquez sur « Actualiser » pour voir ses dernières saisies.</li>
      <li><b>Gérer le parc.</b> « Passage prévu » indique un trajet via le parc. « En route » indique que le chauffeur s’y dirige.
        Seule une entrée confirmée compte dans « Au parc HTRI ». Dans « Parc HTRI », vérifiez la date du navire,
        saisissez le départ et cliquez sur « Programmer la sortie » si Ali ne l’a pas déjà fait. Ali réaffecte les ressources.</li>
      <li><b>Vérifier la fin.</b> Pour un groupage 021 + 022, les deux conteneurs doivent être livrés au port en export,
        ou les deux vides restitués en import. Retrouvez le voyage dans « Voyages terminés » et le solde du dossier dans « Suivi des dossiers ».</li>
    </ol>
  </details>
}

function ContainerLine({ item }: { item: Container }) {
  return <div className="planner-row">
    <div><strong>{item.container_number}</strong><small>{item.flow} · {item.container_type} · {item.route === 'PARK' ? 'Via parc' : 'Direct'}</small></div>
    <div><b>{item.customer}</b><small>{item.booking_reference} · {item.destination}</small></div>
    <div>{item.bt_number}<small>{item.driver || 'À affecter'}</small></div>
    <div><StageBadge stage={item.stage} label={item.label} />
      {item.stage === 'PARKED' ? <>
        <small>Entrée · {format(item.parked_at, true)}</small>
        <small>{item.exit_at ? 'Sortie prévue · ' + format(item.exit_at, true) : 'Sortie à programmer'}</small>
        {item.flow === 'EXPORT' && <small>Navire · {format(item.vessel_at, true)}</small>}
      </> : <small>{item.ended_at ? 'Fin · ' + format(item.ended_at, true) :
        (item.flow === 'EXPORT' ? 'RDV client · ' : 'Arrivée au port · ') + format(item.appointment, true)}</small>}
    </div>
  </div>
}

export function PlannerDashboard() {
  const [tab, select] = useState<Tab>('active')
  const [page, go] = useState(1)
  const [search, change] = useState('')
  const [version, refresh] = useState(0)
  const query = useSearchTerm(search)
  const { data, error } = useResource<Board>(query === null ? '' :
    'planning/tracking/?tab=' + tab + '&page=' + page + '&search=' + encodeURIComponent(query), version)
  const grouped = tab === 'active' || tab === 'finished'
  return <div className="planning planner-board">
    <div className="erp-heading">
      <div><div className="erp-overline">Planification · Heure de Tunis</div><h1>Tableau de bord</h1></div>
      <div className="erp-buttons">
        <button className="erp-btn" onClick={() => { go(1); refresh(v => v + 1) }}><RefreshCw />Actualiser</button>
        <Link className="erp-btn blue" to="/export-planning">Programme des voyages</Link>
      </div>
    </div>
    <Guide />
    <div className="plan-tools">
      <h2>Suivi des voyages transmis à Ali</h2>
      <input type="search" aria-label="Rechercher dans le suivi" placeholder="Client, conteneur, booking ou BT"
        maxLength={254} value={search} onChange={e => { go(1); change(e.target.value) }} />
    </div>
    <div className="planner-stats">
      {(Object.keys(tabs) as Tab[]).map(key => {
        const [title, Icon] = tabs[key]
        return <button key={key} aria-pressed={tab === key} onClick={() => { go(1); select(key) }}>
          <Icon size={19} /><span>{title}</span>
          <strong>{data?.counts?.[key] ?? '—'}</strong>
          <small>{key === 'active' || key === 'finished' ? 'voyages' : 'conteneurs'}</small>
        </button>
      })}
    </div>
    <div className="plan-tools">
      <h2>{tabs[tab][0]}</h2>
      <Link className="erp-btn" to="/park">Gérer les sorties du parc</Link>
      <Link className="erp-btn" to="/monitoring">Voir les dossiers</Link>
    </div>
    {error && <p className="erp-failure" role="alert">{error}</p>}
    {!data && !error && <p role="status">Chargement…</p>}
    {data?.count === 0 && <p className="erp-panel erp-empty">{query ? 'Aucun résultat pour cette recherche.' : tabs[tab][2]}</p>}
    {data?.results.map(row => <article className="erp-panel plan-card" key={row.id}>
      <div className="plan-tools"><h3>Voyage n° {row.load}</h3>
        {grouped && row.items.length === 2 && <span className="erp-tag">Groupage · 2 × 20 pieds</span>}
        <span>Priorité {row.priority}</span>
      </div>
      {row.items.map(item => <ContainerLine key={item.id} item={item} />)}
    </article>)}
    {data && data.count > pageSize && <Pager count={data.count} page={page} go={go} />}
  </div>
}

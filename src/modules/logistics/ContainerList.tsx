import { ChevronRight, Container } from 'lucide-react'
import { date, type ContainerRow } from './logistics.api'

interface Props {
  rows: ContainerRow[]
  selected?: number
  open: (id: number) => void
}

export function ContainerList({ rows, selected, open }: Props) {
  return <>
    <div className="log-row box-row log-labels">
      <span>Conteneur</span><span>Type</span><span>Bookings</span><span>Créé le</span>
    </div>
    {rows.map(row => <button key={row.id} className="log-row box-row" aria-pressed={row.id === selected}
      onClick={() => open(row.id)}>
      <strong><Container />{row.container_number}</strong>
      <span>{row.container_type || '—'}</span>
      <span><span className="box-label">Bookings · </span>{row.booking_count || 'Aucun'}</span>
      <span><span className="box-label">Créé le </span>{date(row.created_at)}</span>
      <ChevronRight />
    </button>)}
  </>
}

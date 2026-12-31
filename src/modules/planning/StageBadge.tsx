import { Box, CheckCircle2, Circle, Clock, Factory, ParkingSquare, Truck } from 'lucide-react'
import './stages.css'

const stages = {
  VALIDATION: ['En attente de validation', 'grey', Clock],
  APPROVED: ['Validé · groupage en attente', 'gold', CheckCircle2],
  READY: ['Validé · à affecter', 'gold', CheckCircle2],
  ASSIGNED: ['Affecté', 'orange', Circle],
  TO_DEPOT: ['En route vers le dépôt', 'blue', Truck],
  COLLECTED: ['Vide récupéré', 'teal', Box],
  TO_CLIENT: ['En route vers le client', 'blue', Truck],
  AT_CLIENT: ['Chez le client', 'purple', Factory],
  LOADING: ['En chargement', 'orange', Box],
  LOADED: ['Chargé', 'green', Box],
  TO_PARK: ['En route vers le parc', 'blue', Truck],
  PARKED: ['Au parc plein', 'purple', ParkingSquare],
  TO_PORT: ['En route vers le port', 'blue', Truck],
  DELIVERED: ['Livré au port', 'green', CheckCircle2],
  FROM_PORT: ['Plein récupéré au port', 'teal', Box],
  UNLOADING: ['En déchargement', 'orange', Box],
  UNLOADED: ['Déchargé', 'teal', Box],
  RETURNING: ['Retour du vide', 'blue', Truck],
  RETURNED: ['Vide restitué', 'green', CheckCircle2],
} as const

export function StageBadge({ stage, label }: { stage: string; label?: string }) {
  const [caption, tone, Icon] = stages[stage as keyof typeof stages] ?? [label || stage, 'grey', Circle]
  return <span className="trip-stage" data-tone={tone}><Icon size={15} aria-hidden="true" />{caption}</span>
}

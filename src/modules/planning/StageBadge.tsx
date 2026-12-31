import './stages.css'

const stages = {
  COORDINATION: ['Rendez-vous à fixer', 'grey', '📅'],
  PLANNING: ['À planifier', 'grey', '⚪'],
  VALIDATION: ['En attente de validation', 'grey', '⚪'],
  APPROVED: ['Validé · groupage en attente', 'gold', '🟡'],
  READY: ['Validé · à affecter', 'gold', '🟡'],
  ASSIGNED: ['Affecté', 'orange', '🟠'],
  TO_DEPOT: ['En route vers le dépôt', 'blue', '🚛'],
  COLLECTED: ['Vide récupéré', 'teal', '📦'],
  TO_CLIENT: ['En route vers le client', 'blue', '🔵'],
  AT_CLIENT: ['Chez le client', 'purple', '🏭'],
  LOADING: ['En chargement', 'orange', '🟠'],
  LOADED: ['Chargé', 'green', '🟢'],
  TO_PARK: ['En route vers le parc', 'blue', '🚛'],
  PARKED: ['Au parc plein', 'purple', '🅿️'],
  TO_PORT: ['En route vers le port', 'blue', '🚛'],
  DELIVERED: ['Livré au port', 'green', '✅'],
  FROM_PORT: ['Plein récupéré au port', 'teal', '📦'],
  UNLOADING: ['En déchargement', 'orange', '🟠'],
  UNLOADED: ['Déchargé', 'teal', '🟢'],
  RETURNING: ['Retour du vide', 'blue', '🚛'],
  RETURNED: ['Vide restitué', 'green', '✅'],
} as const

export function StageEmoji({ stage }: { stage: string }) {
  return <span aria-hidden="true">{stages[stage as keyof typeof stages]?.[2] ?? '⚪'}</span>
}

export function StageBadge({ stage, label }: { stage: string; label?: string }) {
  const [caption, tone] = stages[stage as keyof typeof stages] ?? [label || stage, 'grey']
  return <span className="trip-stage" data-tone={tone}><StageEmoji stage={stage} />{caption}</span>
}

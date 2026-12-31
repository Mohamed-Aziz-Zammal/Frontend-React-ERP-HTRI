export const labels = {
  fuel: 'Gasoil', road: 'Droit de passage', maintenance: 'Maintenance', direct: 'Achats directs',
  stock: 'Achats pour stock', total: 'Coût du mois',
}
type Kind = Exclude<keyof typeof labels, 'total'>
export type Choices = Record<string, [number | string, string][]>
export type Report = {
  month: string
  totals: Record<keyof typeof labels, string>
  vehicles: ({ key: string; label: string } & Record<Exclude<Kind, 'stock'> | 'total', string>)[]
  ledger: { day: string; kind: Kind; key: string; label: string; amount: string }[]
  alerts: { vehicle: string; km: number | null; road: string; until: string | null; last: number | null
    due: number | null; remaining: number | null; status: string }[]
  tires: { id: number; vehicle: string; code: string; position: string; used: number; limit: number | null }[]
  tire_events: { day: string; vehicle: string; code: string; position: string; action: string; km: number; reason: string }[]
  stock: { name: string; category: string; quantity: string; unit: string }[]
  moves: { day: string; name: string; kind: string; quantity: string; notes: string }[]
  deliveries: { label: string; remaining: string; unit: string }[]
  choices: Choices
}

export const sections = {
  '/fleet': 'Coûts mensuels', '/fleet/monitoring': 'Gasoil et route',
  '/maintenance': 'Atelier', '/inventory': 'Stock et achats',
}
export type Section = keyof typeof sections

export const forms = {
  fuel: 'Ravitaillement', road: 'Droit de passage', reading: 'Relevé compteur',
  repair: 'Réparation', oil: 'Vidange', install: 'Montage', remove: 'Démontage',
  tire: 'Nouveau pneu', size: 'Type de pneu',
  invoice: 'Facture', receipt: 'Réception', withdrawal: 'Sortie de stock',
  supplier: 'Fournisseur', article: 'Article', category: 'Catégorie', unit: 'Unité',
}
export type Action = keyof typeof forms
export const actions: Record<Section, Action[]> = {
  '/fleet': ['fuel', 'road', 'repair', 'oil', 'invoice'],
  '/fleet/monitoring': ['fuel', 'road', 'reading'],
  '/maintenance': ['repair', 'oil', 'install', 'remove', 'tire', 'size', 'reading'],
  '/inventory': ['invoice', 'receipt', 'withdrawal', 'article', 'supplier', 'category', 'unit'],
}

export function currentMonth() {
  const parts = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Tunis', year: 'numeric', month: '2-digit' })
  return parts.format(new Date())
}

export function day(value: string | null) {
  return value ? value.split('-').reverse().join('/') : '—'
}

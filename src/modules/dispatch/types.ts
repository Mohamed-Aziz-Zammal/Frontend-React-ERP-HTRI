export type Trip = {
  id: number; bt: string; status: string; start: string; end: string | null
  driver: string | null; phone: string | null; truck: string | null; trailer: string | null
  started: string | null; ended: string | null
}
export type Item = {
  id: number; flow: 'EXPORT' | 'IMPORT'; container_number: string; container_type: string
  booking_reference: string; customer: string; destination: string; appointment: string; vessel_at: string
  load: number; priority: number; grouped: boolean; route: 'DIRECT' | 'PARK'; can_reroute: boolean
  stage: string; label: string; full: boolean; next: string | null; next_label: string | null
  parked_at: string | null; exit_at: string | null; park_minutes: number | null; vessel_minutes: number | null
  return_location: string; shipping_line: string; current: Trip; previous: Trip | null
  events?: { id: number; at: string; user: string; bt: string; description: string }[]
}
export type Write = (item: Item, action: string, body: object, message: string) => void

export function localInput(value = new Date()) {
  const parts = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Tunis', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(value)
  const part = (type: string) => parts.find(row => row.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`
}

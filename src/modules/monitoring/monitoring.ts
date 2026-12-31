import { useEffect, useState } from 'react'
import { apiRequest } from '../../api/client'
import { explain, type Page } from '../logistics/logistics.api'

export type State = 'waiting' | 'running' | 'finished'
export type Filter = State | 'open' | 'park' | 'late' | 'dossiers'
export type Row = {
  id: number; reference: string; customer: string; booking: string | null; flow: 'EXPORT' | 'IMPORT'
  vessel: string; vessel_at: string; location: string; state: State; total: number; remaining: number
  completed: number; percent: string; late: boolean; unregistered: number; parked: number
  total_price?: string; phone?: string
}
export type Board = Page<Row> & {
  summary: Record<Filter | 'containers' | 'delivered' | 'remaining' | 'at_park', number>
  as_of: string
}
export type Container = {
  load?: number | null
  id: number; number: string; type: string; appointment: string | null; stage: string; label: string
  finished: boolean; route: 'DIRECT' | 'PARK' | null; priority: number | null; approved_at: string | null
  sent_at: string | null; parked_at: string | null; exit_at: string | null
  trips: { bt: string; driver: string | null; truck: string | null; trailer: string | null; status: string
    start: string; started: string | null; ended: string | null }[]
  events: { id: number; at: string; description: string; bt: string; user: string | null }[]
}
export type Detail = Row & {
  customer_instructions?: string
  containers: Container[]; distribution: Record<string, number>; shipping_line: string; empty_return_location: string
}

// Keep expanded histories mounted while refreshing, but never show the previous search or dossier.
export function useMonitoring<T extends (Page<unknown> & { summary: object }) | Detail>(path: string, version: number): { data?: T; error?: string } {
  const [snapshot, set] = useState<{ path: string; data?: T; error?: string }>()
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    const { signal } = controller
    let pending = false
    async function load() {
      if (pending || signal.aborted) return
      pending = true
      try {
        const data = await apiRequest<T>(path, { signal })
        if (!data || !('results' in data ? Array.isArray(data.results) && data.summary : Array.isArray(data.containers))) {
          throw new Error('Réponse de suivi incomplète.')
        }
        if (!signal.aborted) set({ path, data })
      } catch (reason) {
        if (!signal.aborted) set({ path, error: explain(reason) })
      } finally {
        pending = false
      }
    }
    queueMicrotask(load)
    const timer = window.setInterval(() => { if (!document.hidden) void load() }, 60000)
    return () => { window.clearInterval(timer); controller.abort() }
  }, [path, version])
  return snapshot?.path === path ? snapshot : {}
}

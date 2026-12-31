export type Customer = { name: string; code: string; phone: string; email: string; address: string }
export type Container = { container_number: string; container_type: string }
export type Choice = { id: number; name: string; details: string; phone?: string }
export type Selection = { existing: boolean; selected: Choice | null }
export type Line = Selection & { key: number; container: Container; seal_number: string }

type Route = {
  customer_location: string; vessel_at: string
} & ({ flow: 'EXPORT'; vessel_name: string; expected_quantity: number; container_type: string
       shipping_line: string; customer_instructions?: string }
  | { flow: 'IMPORT'; shipping_line: string; empty_return_location: string })

type Commercial = { contact_phone: string; total_price: string }
export type Transport = Route & Commercial
export type TransportDetails = Route & Partial<Commercial> & { expected_quantity: number; next_step: 'COORDINATION' | 'PLANNING' }

export type Submission = ({ customer_id: number } | { customer: Customer }) & {
  transport: Transport
  dossier_reference: string
  booking_reference: string
  containers: (({ container_id: number } | { container: Container }) & { seal_number: string })[]
}

export interface Receipt {
  customer: Omit<Customer, 'code'> & { id: number; code: string | null }
  dossier: { id: number; dossier_reference: string; transport: TransportDetails }
  booking: { id: number; booking_reference: string }
  booking_containers: (Container & { id: number; seal_number: string })[]
}


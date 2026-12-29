export type Customer = { name: string; code: string; phone: string; email: string; address: string }
export type Container = { container_number: string; container_type: string }
export type Choice = { id: number; name: string; details: string }
export type Selection = { existing: boolean; selected: Choice | null }
export type Line = Selection & { key: number; container: Container; seal_number: string }

export type Submission = ({ customer_id: number } | { customer: Customer }) & {
  dossier_reference: string
  booking_reference: string
  containers: (({ container_id: number } | { container: Container }) & { seal_number: string })[]
}

export interface Receipt {
  customer: Omit<Customer, 'code'> & { id: number; code: string | null }
  dossier: { id: number; dossier_reference: string }
  booking: { id: number; booking_reference: string }
  booking_containers: (Container & { id: number; seal_number: string })[]
}


export interface CustomerInput {
  name: string
  code: string
  phone: string
  email: string
  address: string
}

export interface Customer extends Omit<CustomerInput, 'code'> {
  id: number
  code: string | null
  created_at: string
}

export interface CustomerPage {
  count: number
  results: Customer[]
}


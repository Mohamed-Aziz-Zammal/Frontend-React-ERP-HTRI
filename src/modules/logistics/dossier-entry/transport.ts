import type { Errors } from './dossierEntry.errors'
import type { Transport } from './dossierEntry.types'

export const initialTransport = {
  total_price: '', contact_phone: '', customer_location: '', vessel_at: '', vessel_name: '',
  expected_quantity: '', container_type: '', shipping_line: '', empty_return_location: '',
  export_shipping_line: '', customer_instructions: '',
}
export type Draft = typeof initialTransport
export type Flow = Transport['flow']

export function prepareTransport(flow: Flow, draft: Draft, errors: Errors): Transport {
  const total_price = draft.total_price.trim().replace(',', '.')
  if (!/^\d{1,12}(\.\d{1,3})?$/.test(total_price)) {
    errors['transport.total_price'] = 'Saisissez un prix positif ou nul, avec trois décimales maximum.'
  }
  const common = { total_price, contact_phone: draft.contact_phone.trim(),
    customer_location: draft.customer_location.trim(), vessel_at: draft.vessel_at }
  if (flow === 'IMPORT') return { ...common, flow, shipping_line: draft.shipping_line.trim(),
    empty_return_location: draft.empty_return_location.trim() }
  const quantity = Number(draft.expected_quantity)
  if (!/^\d+$/.test(draft.expected_quantity) || quantity < 1 || quantity > 2147483647) {
    errors['transport.expected_quantity'] = 'Indiquez un nombre entier supérieur à zéro.'
  }
  const instructions = draft.customer_instructions.trim()
  return { ...common, flow, expected_quantity: quantity, vessel_name: draft.vessel_name.trim(),
    shipping_line: draft.export_shipping_line.trim(), ...(instructions && { customer_instructions: instructions }),
    container_type: draft.container_type.trim() }
}

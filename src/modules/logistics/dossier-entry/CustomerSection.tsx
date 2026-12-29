import { Field } from './Field'
import { RecordSelector } from './RecordSelector'
import type { Customer, Selection } from './dossierEntry.types'
import type { Errors } from './dossierEntry.errors'

export function CustomerSection({ customer, selection, choose, change, errors }: {
  customer: Customer; selection: Selection; choose: (value: Selection) => void
  change: (value: Customer) => void; errors: Errors
}) {
  function props(key: keyof Customer) {
    return { value: customer[key], change: (value: string) => change({ ...customer, [key]: value }),
      error: errors['customer.' + key] }
  }
  return <section>
    <h3>1 · Client</h3>
    <RecordSelector resource="customers" value={selection} onChange={choose} error={errors.customer_id || errors.customer}>
      <div className="draft-fields">
        <Field label="Nom du client" max={200} required {...props('name')} />
        <Field label="Code client" max={50} {...props('code')} />
        <Field label="Téléphone" type="tel" max={30} {...props('phone')} />
        <Field label="Adresse électronique" type="email" max={254} {...props('email')} />
        <Field label="Adresse" {...props('address')} />
      </div>
    </RecordSelector>
  </section>
}

import { useEffect, useRef, useState } from 'react'
import { Save } from 'lucide-react'
import { ApiError } from '../../api/errors'
import { messageFor, updateCustomer } from './customers.api'
import type { Customer, CustomerInput } from './customers.types'

const fields = [
  ['name', 'Nom du client', 'text', 200],
  ['code', 'Code client', 'text', 50],
  ['phone', 'Téléphone', 'tel', 30],
  ['email', 'Adresse électronique', 'email', 254],
  ['address', 'Adresse', 'textarea', undefined],
] as const

export function CustomerForm({ customer, cancel, saved }: {
  customer: Customer; cancel: () => void; saved: (row: Customer) => void
}) {
  const [values, setValues] = useState<CustomerInput>({
    name: customer.name, code: customer.code ?? '', phone: customer.phone,
    email: customer.email, address: customer.address,
  })
  const [errors, setErrors] = useState<Record<string, unknown>>({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setMessage('')
    setErrors({})
    try {
      const result = await updateCustomer(customer.id, values, controller.signal)
      if (!controller.signal.aborted) saved(result)
    } catch (error) {
      if (controller.signal.aborted) return
      if (error instanceof ApiError && error.status === 400) setErrors(error.fields)
      setMessage(messageFor(error, 'write'))
      pending.current = null
      setBusy(false)
    }
  }

  return <form className="customer-form" onSubmit={submit} aria-busy={busy}>
    <h2>Modifier le client</h2>
    {message && <p className="customer-error" role="alert">{message}</p>}
    <fieldset disabled={busy}>
      {fields.map(([key, label, type, maxLength]) => {
        const id = 'customer-' + key
        const props = { id, value: values[key], 'aria-invalid': !!errors[key],
          'aria-describedby': errors[key] ? id + '-error' : undefined,
          onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            setValues({ ...values, [key]: event.target.value }) }
        return <div key={key}>
          <label htmlFor={id}>{label}{key === 'name' && ' *'}</label>
          {type === 'textarea' ? <textarea {...props} rows={3} /> :
            <input {...props} type={type} maxLength={maxLength} required={key === 'name'}
              pattern={key === 'name' ? '.*\\S.*' : undefined} />}
          {!!errors[key] && <p className="customer-error" id={id + '-error'}>{String(errors[key])}</p>}
        </div>
      })}
      <div className="erp-buttons">
        <button className="erp-btn" type="button" onClick={cancel}>Annuler</button>
        <button className="erp-btn blue" type="submit"><Save />{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </fieldset>
  </form>
}


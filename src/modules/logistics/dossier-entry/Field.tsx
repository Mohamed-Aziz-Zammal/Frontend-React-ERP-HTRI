import { useId } from 'react'

export function Field({ label, max, type = 'text', required, value, change, error, suggestions }: {
  suggestions?: string[]
  label: string; max?: number; type?: string; required?: boolean; value: string
  change: (value: string) => void; error?: string
}) {
  const id = useId()
  return <div><label htmlFor={id}>{label}{required && ' *'}</label>
    <input id={id} type={type} maxLength={max} required={required} pattern={required ? '.*\\S.*' : undefined}
      list={suggestions ? id + '-choices' : undefined}
      value={value} onChange={event => change(event.target.value)} aria-invalid={!!error}
      aria-describedby={error ? id + '-error' : undefined} />
    {suggestions && <datalist id={id + '-choices'}>
      {suggestions.map(name => <option key={name} value={name} />)}
    </datalist>}
    <span className="print-value">{value || '—'}</span>
    {error && <p className="entry-error" id={id + '-error'}>{error}</p>}
  </div>
}

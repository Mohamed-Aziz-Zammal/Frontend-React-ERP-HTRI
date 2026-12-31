import { useId } from 'react'
import { Field } from './Field'
import type { Errors } from './dossierEntry.errors'
import type { Draft, Flow } from './transport'

export function TransportSection({ flow, draft, change, errors }: {
  flow: Flow; draft: Draft; change: (draft: Draft) => void; errors: Errors
}) {
  const outbound = flow === 'EXPORT'
  const noteId = useId()
  const noteError = errors['transport.customer_instructions']
  function props(key: keyof Draft) {
    return { required: true, value: draft[key], error: errors['transport.' + key],
      change: (value: string) => change({ ...draft, [key]: value }) }
  }
  return <section>
    <h3>3 · {outbound ? 'Export · Chargement' : 'Import · Livraison'}</h3>
    <div className="draft-fields">
      <Field label="Téléphone de contact" type="tel" max={30} {...props('contact_phone')} />
      <Field label={outbound ? 'Lieu d’empotage' : 'Lieu de livraison en Tunisie'} max={255} {...props('customer_location')} />
      <Field label="Prix total du dossier (TND)" {...props('total_price')} />
      <Field label={outbound ? 'Date du navire (Tunis)' : 'Arrivée au port (Tunis)'} type="datetime-local" {...props('vessel_at')} />
      {outbound ? <>
        <Field label="Compagnie maritime" max={100} {...props('export_shipping_line')}
          error={errors['transport.shipping_line']} suggestions={['MSC', 'Hapag-Lloyd', 'Messina Line', 'Evergreen']} />
        <Field label="Nom du navire" max={100} {...props('vessel_name')} />
        <Field label="Nombre de conteneurs" {...props('expected_quantity')} />
        <Field label="Type de conteneur" max={30} {...props('container_type')} />
      </> : <>
        <Field label="Compagnie maritime" max={100} {...props('shipping_line')} />
        <Field label="Lieu de restitution du vide" max={255} {...props('empty_return_location')} />
      </>}
    </div>
    {outbound && <div className="export-instructions">
      <label htmlFor={noteId}>Consignes du client pour tout le dossier (facultatif)</label>
      <textarea id={noteId} rows={2} maxLength={1000} value={draft.customer_instructions}
        onChange={event => change({ ...draft, customer_instructions: event.target.value })}
        placeholder="Ex. Conteneurs propres, secs et sans odeur pour produits alimentaires."
        aria-invalid={!!noteError} aria-describedby={noteError ? noteId + '-error' : undefined} />
      {noteError && <p className="entry-error" id={noteId + '-error'}>{noteError}</p>}
      <span className="print-value">{draft.customer_instructions || '—'}</span>
    </div>}
    <p className="transport-next">{outbound
      ? 'Étape suivante · Amia saisira les numéros et les rendez-vous de chargement.'
      : 'Étape suivante · Le dossier passe directement à la planification avec Afif.'}</p>
  </section>
}


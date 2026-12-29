import { useRef, useState } from 'react'
import { Plus, Printer, Trash2 } from 'lucide-react'

function Field({ label, max, type = 'text', required = false }: {
  label: string; max?: number; type?: string; required?: boolean
}) {
  const [value, setValue] = useState('')
  return <label>{label}{required && ' *'}
    <input type={type} maxLength={max} required={required} pattern={required ? '.*\\S.*' : undefined}
      value={value} onChange={event => setValue(event.target.value)} />
    <span className="print-value">{value || '—'}</span>
  </label>
}

// The worksheet lives only in the current account's mounted dashboard.
export function DossierDraft() {
  const [containers, setContainers] = useState([1])
  const nextId = useRef(2)
  return <form className="erp-panel entry-draft" autoComplete="off" onSubmit={event => {
    event.preventDefault()
    const seen = new Set<string>()
    for (const input of event.currentTarget.querySelectorAll<HTMLInputElement>('fieldset input[required]')) {
      const number = input.value.trim()
      if (seen.has(number)) {
        input.setCustomValidity('Ce conteneur figure déjà dans le booking.')
        input.reportValidity()
        input.setCustomValidity('')
        return
      }
      seen.add(number)
    }
    window.print()
  }}>
    <h2>Fiche de saisie · Brouillon non enregistré</h2>
    <p className="draft-warning">Aucun envoi à l’ERP. Le brouillon est perdu si vous quittez ou rechargez cette page, ou si la session expire. Vous pouvez le masquer sans le perdre.</p>
    <p>* Champs nécessaires pour imprimer. Les dates de création du client et du dossier sont attribuées automatiquement lors de l’enregistrement dans l’ERP.</p>
    <h3>1 · Client</h3>
    <div className="draft-fields">
      <Field label="Nom du client" max={200} required />
      <Field label="Code client" max={50} />
      <Field label="Téléphone" type="tel" max={30} />
      <Field label="Adresse électronique" type="email" max={254} />
      <Field label="Adresse" />
    </div>
    <h3>2 · Dossier et booking du client</h3>
    <div className="draft-fields">
      <Field label="Référence dossier" max={100} required />
      <Field label="Référence booking" max={100} required />
    </div>
    <p>Les références doivent être uniques. Leur disponibilité dans l’ERP ne peut pas encore être vérifiée ici.</p>
    <h3>3 · Conteneurs du booking</h3>
    {containers.map((id, index) => <fieldset key={id}>
      <legend>Conteneur {index + 1}</legend>
      <div className="draft-fields">
        <Field label="N° conteneur" max={20} required />
        <Field label="Type" max={30} />
        <Field label="N° de scellé" max={100} />
        {containers.length > 1 && <button className="erp-btn" type="button" aria-label={'Retirer le conteneur ' + (index + 1)}
          onClick={() => setContainers(containers.filter(key => key !== id))}><Trash2 />Retirer</button>}
      </div>
    </fieldset>)}
    <div className="erp-buttons">
      <button className="erp-btn" type="button" onClick={() => setContainers([...containers, nextId.current++])}>
        <Plus />Ajouter un conteneur
      </button>
      <button className="erp-btn blue" type="submit"><Printer />Imprimer le brouillon</button>
    </div>
  </form>
}

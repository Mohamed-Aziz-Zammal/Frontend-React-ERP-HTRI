import { Trash2 } from 'lucide-react'
import { Field } from './Field'
import { RecordSelector } from './RecordSelector'
import type { Line } from './dossierEntry.types'
import type { Errors } from './dossierEntry.errors'

export function ContainerSection({ line, index, change, remove, errors }: {
  line: Line; index: number; change: (value: Line) => void; remove?: () => void; errors: Errors
}) {
  const prefix = 'containers.' + index
  const { container } = line
  return <fieldset>
    <legend>Conteneur {index + 1}</legend>
    {remove && <button className="erp-btn remove-line" type="button" aria-label={'Retirer le conteneur ' + (index + 1)}
      onClick={remove}><Trash2 />Retirer</button>}
    <RecordSelector resource="containers" value={line} onChange={value => change({ ...line, ...value })}
      error={errors[prefix] || errors[prefix + '.container_id'] || errors[prefix + '.container']}>
      <div className="draft-fields">
        <Field label="N° conteneur" max={20} required value={container.container_number}
          error={errors[prefix + '.container.container_number']}
          change={container_number => change({ ...line, container: { ...container, container_number } })} />
        <Field label="Type" max={30} value={container.container_type} error={errors[prefix + '.container.container_type']}
          change={container_type => change({ ...line, container: { ...container, container_type } })} />
      </div>
    </RecordSelector>
    <div className="draft-fields seal-field">
      <Field label="N° de scellé" max={100} value={line.seal_number} error={errors[prefix + '.seal_number']}
        change={seal_number => change({ ...line, seal_number })} />
    </div>
  </fieldset>
}

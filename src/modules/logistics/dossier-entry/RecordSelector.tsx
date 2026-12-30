import { useId, useState } from 'react'
import type { Resource } from './dossierEntry.api'
import { useCustomerSearch } from '../../customers/useCustomerSearch'
import { listPath, pageSize, useResource, useSearchTerm, type ContainerRow, type Page } from '../logistics.api'
import type { Choice, Selection } from './dossierEntry.types'

type PickerProps = { onPick: (choice: Choice) => void }

function CustomerPicker({ onPick }: PickerProps) {
  const { data, query, search, error, page, pages, go, refresh } = useCustomerSearch()
  return <div className="entry-picker">
    <div className="erp-buttons">
      <input type="search" value={query} maxLength={254} aria-label="Rechercher un client"
        placeholder="Nom, code, téléphone ou e-mail" onChange={event => search(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault() }} />
      {data && pages > 1 && <>
        <button className="erp-btn" type="button" disabled={page === 1} onClick={() => go(page - 1)}>Précédent</button>
        <span>Page {page} sur {pages}</span>
        <button className="erp-btn" type="button" disabled={page === pages} onClick={() => go(page + 1)}>Suivant</button>
      </>}
    </div>
    {error ? <div className="erp-failure" role="alert">{error}
      <button className="erp-btn" type="button" onClick={refresh}>Réessayer</button>
      {page > 1 && <button className="erp-btn" type="button" onClick={() => go(1)}>Première page</button>}
    </div> : !data ? <p role="status">Chargement de la liste…</p> :
      <div className="entry-results" key={page}>
        {data.results.map(({ id, name, code, phone, email, address }) => {
          const details = [code, phone, email, address].filter(Boolean).join(' · ')
          return <button key={id} type="button" onClick={() => onPick({ id, name, details, phone })}>
            <b>{name}</b><span>{details || 'N° ' + id}</span>
          </button>
        })}
        {!data.results.length && <p>{query.trim() ? 'Aucun client trouvé.' : 'Aucun client enregistré.'}</p>}
      </div>}
  </div>
}

function ContainerPicker({ onPick }: PickerProps) {
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [text, setText] = useState('')
  const query = useSearchTerm(text)
  const path = query === null ? '' : listPath('containers', page, query)
  const { data, error } = useResource<Page<ContainerRow>>(path, version)
  const pages = Math.ceil((data?.count ?? 0) / pageSize)
  return <div className="entry-picker">
    <div className="erp-buttons">
      <input type="search" value={text} maxLength={254} aria-label="Rechercher un conteneur"
        placeholder="N° conteneur, référence, client, scellé"
        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault() }}
        onChange={event => { setPage(1); setText(event.target.value) }} />
      {pages > 1 && <>
        <button className="erp-btn" type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Précédent</button>
        <span>Page {page} sur {pages}</span>
        <button className="erp-btn" type="button" disabled={page === pages} onClick={() => setPage(page + 1)}>Suivant</button>
      </>}
    </div>
    {error ? <div className="erp-failure" role="alert">{error}
      <button type="button" className="erp-btn" onClick={() => setVersion(version + 1)}>Réessayer</button>
      {page > 1 && <button type="button" className="erp-btn" onClick={() => setPage(1)}>Première page</button>}
    </div> : !data ? <p role="status">Chargement de la liste…</p> :
      <div className="entry-results" key={page}>
        {data.results.map(({ id, container_number: name, container_type: details }) =>
          <button key={id} type="button" onClick={() => onPick({ id, name, details })}>
            <b>{name}</b><span>{details || 'N° ' + id}</span>
          </button>)}
        {!data.results.length && <p>{query ? 'Aucun conteneur trouvé.' : 'Aucun conteneur enregistré.'}</p>}
      </div>}
  </div>
}

export function RecordSelector({ resource, value, onChange, error, children }: {
  resource: Resource; value: Selection; onChange: (selection: Selection) => void
  error?: string; children: React.ReactNode
}) {
  const Picker = resource === 'customers' ? CustomerPicker : ContainerPicker
  const group = useId()
  const noun = resource === 'customers' ? 'client' : 'conteneur'
  const { existing, selected } = value
  return <>
    <div className="entry-mode">
      {[true, false].map(mode => <label key={String(mode)}>
        <input type="radio" name={group} checked={existing === mode}
          onChange={() => onChange({ existing: mode, selected })} />
        {mode ? (noun === 'client' ? 'Client existant' : 'Conteneur existant') : 'Nouveau ' + noun}
      </label>)}
    </div>
    {!existing ? children : selected ? <div className="entry-selected">
      <div><b>{selected.name}</b><p>{selected.details || 'N° ' + selected.id}</p></div>
      <button className="erp-btn" type="button" onClick={() => onChange({ existing, selected: null })}>Changer de {noun}</button>
    </div> : <Picker onPick={choice => onChange({ existing, selected: choice })} />}
    {error && <p className="entry-error">{error}</p>}
  </>
}

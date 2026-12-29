import { useEffect, useId, useState } from 'react'
import { listChoices, type Resource } from './dossierEntry.api'
import { failureMessage } from './dossierEntry.errors'
import type { Choice, Selection } from './dossierEntry.types'

function Picker({ resource, onPick }: { resource: Resource; onPick: (choice: Choice) => void }) {
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [data, setData] = useState<Awaited<ReturnType<typeof listChoices>>>()
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    queueMicrotask(() => {
      if (signal.aborted) return
      listChoices(resource, page, signal).then(result => {
        if (!signal.aborted) setData(result)
      }).catch(reason => { if (!signal.aborted) setError(failureMessage(reason)) })
    })
    return () => controller.abort()
  }, [resource, page, version])

  function load(next: number) {
    setQuery('')
    setData(undefined)
    setError('')
    setPage(next)
    setVersion(previous => previous + 1)
  }

  if (error) return <div className="erp-failure" role="alert">{error}
    <button type="button" className="erp-btn" onClick={() => load(page)}>Réessayer</button>
    {page > 1 && <button type="button" className="erp-btn" onClick={() => load(1)}>Première page</button>}
  </div>
  if (!data) return <p role="status">Chargement de la liste…</p>
  if (!data.choices.length) return <p>{resource === 'customers' ? 'Aucun client enregistré.' : 'Aucun conteneur enregistré.'}</p>
  const choices = data.choices.filter(choice =>
    (choice.name + ' ' + choice.details).toLowerCase().includes(query.trim().toLowerCase()))
  return <div className="entry-picker">
    <div className="erp-buttons">
      <input type="search" value={query} aria-label="Filtrer cette page" placeholder="Filtrer cette page"
        onKeyDown={event => { if (event.key === 'Enter') event.preventDefault() }}
        onChange={event => setQuery(event.target.value)} />
      <button className="erp-btn" type="button" disabled={page === 1} onClick={() => load(page - 1)}>Précédent</button>
      <span>Page {page} sur {data.pages}</span>
      <button className="erp-btn" type="button" disabled={page === data.pages} onClick={() => load(page + 1)}>Suivant</button>
    </div>
    <div className="entry-results">
      {choices.map(choice => <button key={choice.id} type="button" onClick={() => onPick(choice)}>
        <b>{choice.name}</b><span>{choice.details || 'N° ' + choice.id}</span>
      </button>)}
      {!choices.length && <p>Aucun résultat sur cette page.</p>}
    </div>
  </div>
}

export function RecordSelector({ resource, value, onChange, error, children }: {
  resource: Resource; value: Selection; onChange: (selection: Selection) => void
  error?: string; children: React.ReactNode
}) {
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
    </div> : <Picker resource={resource} onPick={choice => onChange({ existing, selected: choice })} />}
    {error && <p className="entry-error">{error}</p>}
  </>
}

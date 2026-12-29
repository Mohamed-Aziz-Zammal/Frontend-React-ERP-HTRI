import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { pageSize } from './customers.api'
import type { useCustomerSearch } from './useCustomerSearch'

export function CustomerList({ list, selected, open, locked, clearSelection }: {
  list: ReturnType<typeof useCustomerSearch>; selected: number | null; open: (id: number) => void; locked: boolean; clearSelection: () => void
}) {
  const { data, page, query, pages, error } = list
  const first = (page - 1) * pageSize
  return <section className="erp-panel customer-list">
    <h2>Liste des clients</h2>
    <label className="customer-search">
      <Search />
      <input type="search" disabled={locked} maxLength={254} aria-label="Rechercher un client" value={query}
        placeholder="Rechercher par nom, code, téléphone ou e-mail" onChange={event => { clearSelection(); list.search(event.target.value) }} />
    </label>
    {error ? <div className="erp-failure" role="alert">{error}
      <button className="erp-btn" onClick={list.refresh}>Réessayer</button>
      {page > 1 && <button className="erp-btn" onClick={() => list.go(1)}>Première page</button>}
    </div> : !data ? <p className="erp-empty" role="status">Chargement des clients…</p> :
      !data.results.length ? <p className="erp-empty" role="status">{query.trim() ? 'Aucun client trouvé.' : 'Aucun client enregistré.'}</p> :
        <>
          <div className="customer-row customer-labels" aria-hidden="true"><span>Client</span><span>Code</span><span>Téléphone</span></div>
          {data.results.map(row => <button key={row.id} className="customer-row" aria-pressed={selected === row.id}
            disabled={locked} onClick={() => open(row.id)}>
            <span><span className="erp-avatar" aria-hidden="true">{row.name.trim().split(/\s+/).slice(0, 3).map(part => part[0]).join('').toUpperCase()}</span>
              <b>{row.name}</b></span>
            <span>{row.code || '—'}</span><span>{row.phone || '—'}</span><ChevronRight />
          </button>)}
          <div className="customer-pager">
            <span aria-live="polite">{first + 1} à {first + data.results.length} sur {data.count}</span>
            <div className="erp-buttons">
              <button className="erp-btn" aria-label="Page précédente" disabled={locked || page === 1} onClick={() => { clearSelection(); list.go(page - 1) }}><ChevronLeft /></button>
              Page {page} sur {pages}
              <button className="erp-btn" aria-label="Page suivante" disabled={locked || page === pages} onClick={() => { clearSelection(); list.go(page + 1) }}><ChevronRight /></button>
            </div>
          </div>
        </>}
  </section>
}

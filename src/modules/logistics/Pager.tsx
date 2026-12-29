import { ChevronLeft, ChevronRight } from 'lucide-react'
import { pageSize } from './logistics.api'

export function Pager({ count, page, go }: { count: number; page: number; go: (page: number) => void }) {
  const pages = Math.ceil(count / pageSize)
  return <div className="log-line log-pager">
    <span>{(page - 1) * pageSize + 1} à {Math.min(page * pageSize, count)} sur {count}</span>
    <div className="erp-buttons">
      {pages > 1 && <button className="erp-icon" aria-label="Page précédente" disabled={page === 1}
        onClick={() => go(page - 1)}><ChevronLeft /></button>}
      Page {page} sur {pages}
      {pages > 1 && <button className="erp-icon" aria-label="Page suivante" disabled={page >= pages}
        onClick={() => go(page + 1)}><ChevronRight /></button>}
    </div>
  </div>
}

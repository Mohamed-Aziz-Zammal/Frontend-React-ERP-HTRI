import { useRef, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { CustomerDetails } from './CustomerDetails'
import { CustomerList } from './CustomerList'
import { useCustomerSearch } from './useCustomerSearch'
import './customers.css'

export function CustomersPage({ admin }: { admin: boolean }) {
  const list = useCustomerSearch()
  const [selected, setSelected] = useState<number | null>(null)
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const area = useRef<HTMLDivElement>(null)
  function clearSelection() {
    setSelected(null)
    setNotice('')
  }
  function close() {
    setSelected(null)
    const previous = area.current?.querySelector<HTMLElement>('[aria-pressed=true]')
    previous?.focus()
  }
  function deleted() {
    close()
    setNotice('Le client a été supprimé.')
    list.go(list.data?.results.length === 1 && list.page > 1 ? list.page - 1 : list.page)
  }
  return <div ref={area} className="customers">
    <div className="erp-heading">
      <div><div className="erp-overline">Clients & logistique</div>
        <div className="customer-title"><h1>Clients</h1>
          {list.data && <span className="erp-tag">{list.data.count.toLocaleString('fr-FR')} {list.query.trim() ? 'résultat' : 'client'}{list.data.count > 1 && 's'}</span>}
        </div>
      </div>
      <button className="erp-btn" disabled={editing} onClick={() => { clearSelection(); list.refresh() }}>
        <RefreshCw />Actualiser
      </button>
    </div>
    {notice && <p role="status" className="customer-success">{notice}</p>}
    <div className={selected === null ? 'customer-grid' : 'customer-grid has-selection'}>
      <CustomerList list={list} selected={selected} locked={editing} clearSelection={clearSelection}
        open={id => { setNotice(''); setSelected(id) }} />
      {selected !== null && <CustomerDetails id={selected} key={selected} admin={admin} close={close}
        changed={() => list.go(1)} deleted={deleted} editing={editing} edit={setEditing} />}
    </div>
  </div>
}

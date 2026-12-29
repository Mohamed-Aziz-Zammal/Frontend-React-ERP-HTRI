import { useEffect, useState } from 'react'
import { listCustomers, messageFor, pageSize } from './customers.api'
import type { CustomerPage } from './customers.types'

export function useCustomerSearch() {
  const [request, setRequest] = useState({ query: '', page: 1, delay: 0 })
  const [data, setData] = useState<CustomerPage>()
  const [error, setError] = useState('')
  const { query, page } = request

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(() => {
      listCustomers(page, query, signal).then(result => {
        if (!signal.aborted) setData(result)
      }).catch(reason => {
        if (!signal.aborted) setError(messageFor(reason))
      })
    }, request.delay)
    return () => { clearTimeout(timer); controller.abort() }
  }, [request, page, query])

  function load(next: typeof request) {
    setData(undefined)
    setError('')
    setRequest(next)
  }
  return {
    query, page, data, error,
    pages: Math.max(1, Math.ceil((data?.count ?? 0) / pageSize)),
    search: (value: string) => load({ query: value, page: 1, delay: value.trim() ? 350 : 0 }),
    go: (next: number) => load({ query, page: next, delay: 0 }),
    refresh: () => load({ query, page, delay: 0 }),
  }
}


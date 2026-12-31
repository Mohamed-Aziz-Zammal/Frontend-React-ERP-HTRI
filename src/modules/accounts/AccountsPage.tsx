import { useEffect, useState } from 'react'
import { RefreshCw, UserPlus } from 'lucide-react'
import { apiRequest } from '../../api/client'
import { format } from '../../features/dashboard/data'
import { AccountEditor } from './AccountEditor'
import { explain, type Account, type Edit } from './accounts'
import './accounts.css'

type Report = { results: Account[]; roles: Record<string, string>; month: string; as_of: string }

function duration(seconds: number) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return pad(Math.floor(seconds / 3600)) + ':' + pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60)
}

function status(account: Account) {
  return !account.active ? 'Suspendu' : account.online ? 'Connecté' : 'Hors ligne'
}

export function AccountsPage() {
  const [data, setData] = useState<Report>()
  const [month, choose] = useState('')
  const [filter, select] = useState('')
  const [term, search] = useState('')
  const [edit, open] = useState<Edit>()
  const [message, notify] = useState('')
  const [error, setError] = useState('')
  const [version, refresh] = useState(0)

  useEffect(() => {
    if (edit) return
    const controller = new AbortController()
    const signal = controller.signal
    let pending = false
    async function load() {
      if (signal.aborted || pending) return
      pending = true
      try {
        const result = await apiRequest<Report>('accounts/' + (month ? '?month=' + encodeURIComponent(month) : ''), { signal })
        if (!Array.isArray(result?.results) || !result.roles) throw new Error()
        if (!signal.aborted) {
          setData(result)
          setError('')
        }
      } catch (reason) {
        if (!signal.aborted) {
          setError(explain(reason))
          setData(undefined)
        }
      } finally { pending = false }
    }
    queueMicrotask(load)
    const timer = window.setInterval(() => { if (!document.hidden) void load() }, 60000)
    return () => { controller.abort(); window.clearInterval(timer) }
  }, [version, month, edit])

  function close(notice = '') {
    notify(notice)
    if (notice) {
      setData(undefined)
      select('')
      search('')
    }
    open(undefined)
  }
  const matches = data?.results.filter(user => (!filter || status(user) === filter) &&
    [user.username, user.email, user.full_name, ...user.roles.map(r => data.roles[r])].join(' ')
      .toLowerCase().includes(term.trim().toLowerCase())) ?? []

  return <div className="accounts">
    <div className="erp-heading">
      <div><div className="erp-overline">Administration</div><h1>Comptes</h1>
        <p>Durée de connexion · Heures, minutes et secondes · Tunis</p></div>
      {!edit && <div className="erp-buttons">
        <button className="erp-btn" onClick={() => refresh(n => n + 1)}><RefreshCw size={15} />Actualiser</button>
        <button className="erp-btn blue" disabled={!data} onClick={() => { notify(''); open({ kind: 'new' }) }}>
          <UserPlus size={16} />Nouveau compte</button></div>}
    </div>
    {message && <p className="account-notice" role="status">{message}</p>}
    {error && <p className="erp-failure" role="alert">{error}</p>}
    {!data && !error && <p role="status">Chargement des comptes…</p>}
    {data && (edit ? <AccountEditor edit={edit} roles={data.roles} close={close} /> : <>
      <div className="account-counts">
        {['', 'Connecté', 'Hors ligne', 'Suspendu'].map((value, i) =>
          <button className="erp-panel" key={value} aria-pressed={value === filter} onClick={() => select(value)}>
            {['Tous les comptes', 'Connectés', 'Hors ligne', 'Suspendus'][i]}
            <strong>{data.results.filter(u => !value || status(u) === value).length}</strong>
          </button>)}
      </div>
      <section className="erp-panel">
        <div className="account-toolbar">
          <label>Recherche<input type="search" placeholder="Nom, identifiant, e-mail ou rôle" value={term}
            onChange={event => search(event.target.value)} /></label>
          <label>Mois de connexion<input type="month" value={data.month}
            onChange={event => { choose(event.target.value); setData(undefined); refresh(n => n + 1) }} /></label>
        </div>
        <p>Mis à jour le {format(data.as_of, true)} · Cumul depuis le début du suivi. Une session se termine à la déconnexion,
          à la suspension, à la connexion suivante ou après 30 min d’inactivité, dans la limite de 8 h.</p>
        {!matches.length ? <p className="erp-empty">Aucun compte trouvé.</p> :
          <div className="erp-table"><table><thead><tr>
            <th>Compte</th><th>Rôles</th><th>État</th><th>Dernière connexion</th>
            <th>Aujourd’hui</th><th>{data.month}</th><th>Cumul</th><th>Accès</th>
          </tr></thead><tbody>{matches.map(user => <tr key={user.id}>
            <td>{user.full_name || user.username}<small>{user.full_name && user.username + ' · '}{user.email}</small></td>
            <td>{user.roles.map(r => <small key={r}>{data.roles[r]}</small>)}{!user.roles.length && '—'}</td>
            <td><span className="erp-tag" data-state={status(user)}>{status(user)}</span></td>
            <td>{format(user.last_login, true)}</td>
            <td>{duration(user.seconds.today)}</td><td>{duration(user.seconds.month)}</td>
            <td><strong>{duration(user.seconds.total)}</strong></td>
            <td>{user.editable ? <div className="erp-buttons">
              <button className="erp-btn" onClick={() => { notify(''); open({ kind: 'roles', account: user }) }}>Rôles</button>
              <button className="erp-btn" onClick={() => { notify(''); open({ kind: 'password', account: user }) }}>Mot de passe</button>
              <button className={'erp-btn ' + (user.active ? 'danger' : '')}
                onClick={() => { notify(''); open({ kind: 'status', account: user }) }}>{user.active ? 'Suspendre' : 'Réactiver'}</button>
            </div> : 'Protégé'}</td>
          </tr>)}</tbody></table></div>}
      </section>
    </>)}
  </div>
}

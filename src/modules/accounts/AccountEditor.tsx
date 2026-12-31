import { useState, type FormEvent } from 'react'
import { apiRequest } from '../../api/client'
import { explain, fields, type Edit } from './accounts'

export function AccountEditor({ edit, roles, close }: {
  edit: Edit; roles: Record<string, string>; close: (notice?: string) => void
}) {
  const account = edit.kind === 'new' ? undefined : edit.account
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const title = edit.kind === 'new' ? 'Nouveau compte' : edit.kind === 'roles'
    ? 'Modifier les rôles' : account?.active ? 'Suspendre le compte' : 'Réactiver le compte'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const selected = form.getAll('roles')
    const body = edit.kind === 'status' ? { active: !edit.account.active }
      : edit.kind === 'roles' ? { roles: selected } : { ...Object.fromEntries(form.entries()), roles: selected }
    setBusy(true)
    setError('')
    try {
      await apiRequest(account ? 'accounts/' + account.id + '/access/' : 'accounts/', { method: 'POST', body })
      close(edit.kind === 'new' ? 'Compte créé.' : edit.kind === 'roles' ? 'Rôles enregistrés.'
        : account?.active ? 'Compte suspendu et session révoquée.' : 'Compte réactivé. Une nouvelle connexion est nécessaire.')
    } catch (reason) {
      setError(explain(reason))
      setBusy(false)
    }
  }

  return <form className="erp-panel" aria-label={title} onSubmit={submit}>
    <h2>{title}</h2>
    {account && <p><strong>{account.username}</strong> · {account.email}</p>}
    <fieldset disabled={busy}>
      {edit.kind === 'new' && <div className="account-fields">
        {fields.map(([key, name, type]) => <label key={key}>{name}
          <input name={key} type={type} required={!['first_name', 'last_name'].includes(key)}
            autoComplete={type === 'password' ? 'new-password' : 'off'} />
        </label>)}
      </div>}
      {edit.kind === 'status' ? <p>{edit.account.active
        ? 'La session sera interrompue et la connexion bloquée. Les rôles et les heures seront conservés.'
        : 'Cette personne pourra se reconnecter avec ses rôles actuels.'}</p> :
        <fieldset><legend>Rôles métier</legend>
          <div className="account-fields">{Object.entries(roles).map(([key, label]) =>
            <label key={key} className="account-role"><input type="checkbox" name="roles" value={key}
              defaultChecked={account?.roles.includes(key)} />{label}</label>)}</div>
          <p>Sans rôle, le compte ne dispose d’aucun espace métier.</p>
        </fieldset>}
      {error && <p role="alert" className="erp-failure">{error}</p>}
      <div className="erp-buttons">
        <button type="submit" className={'erp-btn ' + (edit.kind === 'status' && account?.active ? 'danger' : 'blue')}>
          {busy ? 'Enregistrement…' : edit.kind === 'status' ? 'Confirmer' : edit.kind === 'new' ? 'Créer le compte' : 'Enregistrer'}</button>
        <button type="button" className="erp-btn" onClick={() => close()}>Annuler</button>
      </div>
    </fieldset>
  </form>
}

import { ApiError } from '../api/errors'

const channelName = 'htri.auth.change'
type Change = 'login' | 'logout' | 'invalid'
let bus: BroadcastChannel | null = null

function channel() {
  try {
    return new window.BroadcastChannel(channelName)
  } catch {
    return null
  }
}

// Messages carry no identity, credentials or session identifiers. Django confirms the current user.
export function notifyTabs(change: Change) {
  if (bus) {
    bus.postMessage(change)
    return
  }
  try {
    localStorage.setItem(channelName, change)
    localStorage.removeItem(channelName)
  } catch {
    // Visibility and periodic checks still work with browser storage disabled.
  }
}

export function listenToTabs(receive: (change: Change) => void) {
  // Reuse the listening port: a separate sender would echo changes to this tab.
  bus = channel()
  function accept(value: unknown) {
    if (value === 'login' || value === 'logout' || value === 'invalid') receive(value)
  }
  function onStorage(event: StorageEvent) {
    if (event.key === channelName) accept(event.newValue)
  }
  if (bus) bus.onmessage = event => accept(event.data)
  window.addEventListener('storage', onStorage)
  return () => {
    bus?.close()
    bus = null
    window.removeEventListener('storage', onStorage)
  }
}

// Do not queue a stale logout behind a login in another tab.
export async function changeSession(write: () => Promise<void>) {
  if (!navigator.locks) return write()
  await navigator.locks.request('htri.auth.transition', { ifAvailable: true }, async lock => {
    if (!lock) {
      throw new ApiError(409, 'session_busy', 'Une connexion ou déconnexion est déjà en cours.')
    }
    await write()
  })
}

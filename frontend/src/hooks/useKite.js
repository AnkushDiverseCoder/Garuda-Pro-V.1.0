import { api } from '@/lib/api'
import { useRequest } from './useRequest'

/* Is THIS user's Zerodha Kite connected today? {connected, user, source}
   The server caches the answer for 30 s, so polling every minute is cheap. */
export function useKiteStatus({ pollMs = 60_000 } = {}) {
  const r = useRequest(() => api.kiteStatus(), [], { pollMs })
  return { ...r, connected: !!r.data?.connected, kiteUser: r.data?.user || '', source: r.data?.source || '' }
}

/* Is Kite / Claude set up for this user? {kite:{ok,reason}, claude:{ok,reason}} */
export function useSetupStatus() {
  return useRequest(() => api.setupStatus(), [])
}

/* Everything the Zerodha tab needs: status + this user's connection settings,
   and the actions (one-click login, paste-code fallback, choose shared/own key). */
export function useKiteConnection() {
  const status = useKiteStatus({ pollMs: 60_000 })
  const settings = useRequest(() => api.kiteSettings(), [])

  const refresh = async () => { await Promise.all([status.reload({ quiet: true }), settings.reload({ quiet: true })]) }

  /* Opens Zerodha in this tab; after login Zerodha sends the browser back to
     /kite/callback, which connects and returns to Settings by itself. */
  const openLogin = async () => {
    const r = await api.kiteLoginUrl()
    if (r?.url) { window.location.assign(r.url); return { ok: true } }
    return { ok: false, error: r?.error || 'Could not get the Zerodha login link.' }
  }

  /* Fallback: paste the request_token from the address bar */
  const connectWithCode = async (code) => {
    const r = await api.kiteConnect(code.trim())
    await refresh()
    return r?.connected ? { ok: true } : { ok: false, error: r?.error || 'Zerodha did not accept that code — please log in again.' }
  }

  const saveMode = async (mode, apiKey = '', apiSecret = '') => {
    const r = await api.kiteSetSettings({ mode, api_key: apiKey, api_secret: apiSecret })
    await refresh()
    return r?.error ? { ok: false, error: r.error } : { ok: true }
  }

  return { status, settings: settings.data, settingsState: settings.state, refresh, openLogin, connectWithCode, saveMode }
}

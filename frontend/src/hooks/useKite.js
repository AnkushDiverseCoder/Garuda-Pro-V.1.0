import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { useRequest } from './useRequest'
import { refreshShared, useShared } from './useShared'

/* Is THIS user's Zerodha Kite connected today? {connected, user, source}
   The server caches the answer for 30 s, so polling every minute is cheap. */
export function useKiteStatus() {
  const r = useShared('kite-status', api.kiteStatus, { pollMs: 60_000 })
  // team = a Dhan member: live data comes from the Admin's Zerodha login (14 Dec 2026)
  return { ...r, connected: !!r.data?.connected, kiteUser: r.data?.user || '', source: r.data?.source || '', team: !!r.data?.team }
}

/* Is Kite / Claude set up for this user? {kite:{ok,reason}, claude:{ok,reason}} */
export function useSetupStatus() {
  return useShared('setup-status', api.setupStatus)
}

/* Pull the request_token out of whatever was pasted: the whole address from
   Zerodha's page, or just the code itself. */
export function extractRequestToken(text = '') {
  const m = String(text).match(/request_token=([^&\s#]+)/)
  return (m ? decodeURIComponent(m[1]) : String(text)).trim()
}

const WAIT_MS = 10 * 60_000

/* Opens Zerodha's login in a NEW TAB. While the person logs in there, this
   tab keeps checking; when Zerodha sends them back, the Garuda callback page
   tells this tab at once (and closes itself). `stuck` turns true when they come
   back to this tab still not connected — Zerodha sent them somewhere else. */
export function useKiteLogin() {
  const status = useKiteStatus()
  const [waiting, setWaiting] = useState(false)
  const [stuck, setStuck] = useState(false)

  const open = async () => {
    setStuck(false)
    const w = window.open('', '_blank')            // opened inside the click, so no pop-up block
    const r = await api.kiteLoginUrl()
    if (!r?.url) { w?.close(); return { ok: false, error: r?.error || 'Could not get the Zerodha login link.' } }
    if (w) { w.opener = null; w.location.href = r.url } else window.location.assign(r.url)
    setWaiting(true)
    return { ok: true }
  }

  useEffect(() => {
    if (!waiting) return undefined
    const check = () => status.reload({ quiet: true })
    const id = setInterval(check, 3000)
    const stop = setTimeout(() => setWaiting(false), WAIT_MS)
    let bc
    try { bc = new BroadcastChannel('garuda-kite'); bc.onmessage = check } catch { /* old browser: polling covers it */ }
    const onBack = () => { if (document.visibilityState === 'visible') setTimeout(async () => {
      const r = await status.reload({ quiet: true }); if (!r?.connected) setStuck(true) }, 2500) }
    document.addEventListener('visibilitychange', onBack)
    return () => { clearInterval(id); clearTimeout(stop); bc?.close(); document.removeEventListener('visibilitychange', onBack) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting])

  useEffect(() => {
    if (waiting && status.connected) {
      setWaiting(false); setStuck(false)
      refreshShared('setup-status'); refreshShared('dash-indices'); refreshShared('dash-summary')
    }
  }, [waiting, status.connected])

  return { open, waiting, stuck, connected: status.connected, statusState: status.state }
}

/* Everything the Zerodha tab needs: status + this user's connection settings,
   and the actions (one-click login, paste-code fallback, choose shared/own key). */
export function useKiteConnection() {
  const status = useKiteStatus()
  const login = useKiteLogin()
  const settings = useRequest(() => api.kiteSettings(), [])

  const refresh = async () => { await Promise.all([status.reload({ quiet: true }), settings.reload({ quiet: true })]) }

  /* Fallback: paste the address (or just the code) from Zerodha's page */
  const connectWithCode = async (text) => {
    const code = extractRequestToken(text)
    if (!code) return { ok: false, error: 'Paste the address from Zerodha’s page first.' }
    const r = await api.kiteConnect(code)
    await refresh()
    if (r?.connected) { refreshShared('setup-status'); refreshShared('dash-indices'); refreshShared('dash-summary') }
    return r?.connected ? { ok: true } : { ok: false, error: r?.error || 'Zerodha did not accept that code — please log in again.' }
  }

  const saveMode = async (mode, apiKey = '', apiSecret = '') => {
    const r = await api.kiteSetSettings({ mode, api_key: apiKey, api_secret: apiSecret })
    await refresh()
    return r?.error ? { ok: false, error: r.error } : { ok: true }
  }

  return { status, settings: settings.data, settingsState: settings.state, refresh, login, connectWithCode, saveMode }
}

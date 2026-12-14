import { useEffect, useState } from 'react'
import { req } from '@/lib/api'
import { NAV } from '@/nav.js'
import { refreshShared, useShared } from './useShared'

/* Which broker THIS member's own account is on (owner, 14 Dec 2026):
   Zerodha (default, and always for the Admin) or Dhan. Live prices keep
   coming from Zerodha either way; only the member's own holdings, funds and
   trades come from Dhan. {broker, label, can_choose, dhan:{…}} */
export function useBroker() {
  const r = useShared('broker', () => req('/api/broker'))
  const d = r.data && !r.data.error ? r.data : null
  return { ...r, broker: d?.broker || 'zerodha', label: d?.label || 'Zerodha', canChoose: !!d?.can_choose, dhan: d?.dhan || {} }
}

const post = (path, body = {}) => req(path, { method: 'POST', body: JSON.stringify(body) })

/* Everything after a broker change: every page that shows live data or the
   member's own account reads again. */
function refreshAll() {
  ;['broker', 'kite-status', 'setup-status', 'dash-indices', 'dash-summary'].forEach((k) => refreshShared(k))
}

/* Settings actions: choose the broker, connect Dhan (paste a token, or the
   one-click login with a saved API key), disconnect. */
export function useBrokerActions() {
  const [waiting, setWaiting] = useState(false)
  const done = (r, okText) => {
    refreshAll()
    const err = r?.error || (r?._offline ? 'The Garuda server is not reachable.' : r?._error ? `Could not save (${r._error}).` : '')
    return err ? { ok: false, error: err } : { ok: true, text: okText }
  }
  const choose = async (broker) => done(await post('/api/broker', { broker }), broker === 'dhan' ? 'Dhan chosen. Now connect your Dhan account below.' : 'Back on Zerodha.')
  const saveToken = async (client_id, access_token) => done(await post('/api/dhan/token', { client_id, access_token }), 'Dhan is connected.')
  const saveApp = async (client_id, app_id, app_secret) => done(await post('/api/dhan/app', { client_id, app_id, app_secret }), 'Saved. Now press Log in with Dhan.')
  const consume = async (token_id) => done(await post('/api/dhan/consume', { token_id }), 'Dhan is connected.')
  const disconnect = async () => done(await post('/api/dhan/disconnect'), 'Dhan is disconnected.')

  /* One-click login: Dhan opens in a new tab; Garuda's /dhan/callback page
     sends the login code back to this tab, which finishes the login. */
  const open = async () => {
    const w = window.open('', '_blank')            // opened inside the click, so no pop-up block
    const r = await req('/api/dhan/login-url')
    if (!r?.url) { w?.close(); return { ok: false, error: r?.error || 'Could not get the Dhan login link.' } }
    if (w) { w.opener = null; w.location.href = r.url } else window.location.assign(r.url)
    setWaiting(true)
    return { ok: true }
  }
  const [result, setResult] = useState(null)
  useEffect(() => {
    if (!waiting) return undefined
    let bc
    try {
      bc = new BroadcastChannel('garuda-dhan')
      bc.onmessage = async (e) => { if (e.data?.tokenId) { setWaiting(false); setResult(await consume(e.data.tokenId)) } }
    } catch { /* old browser: the callback page brings the code back in the address instead */ }
    const stop = setTimeout(() => setWaiting(false), 10 * 60_000)
    return () => { bc?.close(); clearTimeout(stop) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting])

  return { choose, saveToken, saveApp, consume, disconnect, open, waiting, result }
}

/* The menu with "My Zerodha" named after the member's own broker. */
export function useNav() {
  const { label } = useBroker()
  if (label === 'Zerodha') return NAV
  return NAV.map((n) => (n.to === '/app/zerodha'
    ? { ...n, label: `My ${label}`, note: `Your own ${label} holdings, cash and today's trading — charts and a health check. Only you can see it.` }
    : n))
}

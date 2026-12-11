/*
  Request layer (ported from Garuda Investment's lib/api.js).
  - attaches the login token (Authorization: Bearer …) to every call
  - a 401 means the session expired → clear it and go back to the login page
  - a stopped backend never crashes the UI → returns { _offline: true }
*/

/* Public auth endpoints answer 401/429 as a NORMAL result (wrong recovery key,
   too many attempts) — they must not be mistaken for an expired session. */
const PASSTHRU = ['/api/auth/admin-recover']

export async function req(path, options = {}) {
  try {
    const token = localStorage.getItem('garuda_token')
    const r = await fetch(path, {
      cache: 'no-store',
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    })
    if (PASSTHRU.some((p) => path.startsWith(p))) {
      const body = await r.json().catch(() => null)
      return body || { _error: `HTTP ${r.status}` }
    }
    if (r.status === 401) {
      localStorage.removeItem('garuda_token')
      localStorage.removeItem('garuda_user')
      if (window.location.pathname !== '/') window.location.assign('/')
      return { _error: 'auth' }
    }
    if (!r.ok) return { _error: `HTTP ${r.status}` }
    return await r.json()
  } catch {
    return { _offline: true }
  }
}

/* Download a file (e.g. an Excel export) with the login token attached. */
export async function downloadFile(path, filename) {
  try {
    const token = localStorage.getItem('garuda_token')
    const r = await fetch(path, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
    if (!r.ok) return false
    const blob = await r.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = filename
    document.body.appendChild(a); a.click(); a.remove()
    URL.revokeObjectURL(url)
    return true
  } catch { return false }
}

/* A long scan can outlive a proxy's timeout: the server still finishes and
   caches it for the day, so on a network failure ask for the saved copy
   (same recovery as the old app). */
export async function runScan(key, call) {
  const r = await call()
  if (!r || !(r._offline || r._error)) return r
  for (const wait of [1200, 3000, 6000]) {
    await new Promise((done) => setTimeout(done, wait))
    const saved = await req('/api/scanner/last?key=' + encodeURIComponent(key))
    if (saved && saved.found && saved.payload && !saved.payload.error) {
      return { ...saved.payload, _recovered: true, _savedAt: saved.at || '' }
    }
  }
  return r
}

const post = (path, body) => req(path, { method: 'POST', body: JSON.stringify(body ?? {}) })

export const api = {
  health: () => req('/api/health'),
  me: () => req('/api/auth/me'),
  recoveryAvailable: () => req('/api/auth/recovery-available'),
  adminRecover: (recovery_key, new_password) => post('/api/auth/admin-recover', { recovery_key, new_password }),
  changePassword: (old_password, new_password) => post('/api/auth/change-password', { old_password, new_password }),
  // admin — team logins
  adminUsers: () => req('/api/admin/users'),
  adminTeam: () => req('/api/admin/team'),
  adminCreateUser: (b) => post('/api/admin/create-user', b),
  adminResetPassword: (user_id, new_password) => post('/api/admin/reset-password', { user_id, new_password }),
  adminSetActive: (user_id, active) => post('/api/admin/set-active', { user_id, active }),
  adminDeleteUser: (user_id) => post('/api/admin/delete-user', { user_id }),
  adminSetKiteSharing: (user_id, allowed) => post('/api/admin/kite-sharing', { user_id, allowed }),

  // Claude AI
  aiSettings: () => req('/api/ai/settings'),
  aiSetSettings: (b) => post('/api/ai/settings', b),
  aiTestKey: (api_key = '') => post('/api/ai/test-key', { api_key }),
  aiWallet: () => req('/api/ai/wallet'),
  aiRecharge: (amount_inr, note = '') => post('/api/admin/ai-wallet/recharge', { amount_inr, note }),
  aiSetLowAlert: (amount_inr) => post('/api/admin/ai-wallet/low-alert', { amount_inr }),

  // ---- Cycle 0: foundation ----
  kiteStatus: () => req('/api/kite/status'),
  kiteLoginUrl: () => req('/api/kite/login-url'),
  kiteSettings: () => req('/api/kite/settings'),
  kiteSetSettings: (b) => post('/api/kite/settings', b),
  kiteConnect: (request_token) => post('/api/kite/connect', { request_token }),
  setupStatus: () => req('/api/setup/status'),
  dashIndices: () => req('/api/dashboard/indices'),
  adminStorage: () => req('/api/admin/storage'),
  sectorRotation: () => req('/api/markets/sector-rotation'),
  sectorHeatmap: (sector) => req(`/api/markets/heatmap?sector=${encodeURIComponent(sector)}`),
  sectorLeaders: (sector, capital = 0, riskPct = 1) =>
    req(`/api/markets/sector-leaders?sector=${encodeURIComponent(sector)}&capital=${Number(capital) || 0}&risk_pct=${Number(riskPct) || 1}`),
  dashSummary: () => req('/api/dashboard/summary'),
  symbols: () => req('/api/symbols'),
  lastScan: (key) => req('/api/scanner/last?key=' + encodeURIComponent(key)),
  clearLastScan: (key) => req('/api/scanner/last/clear?key=' + encodeURIComponent(key), { method: 'POST' }),
}

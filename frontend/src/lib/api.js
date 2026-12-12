/*
  Request layer (ported from Garuda Investment's lib/api.js, sign-in hardened).
  - the 15-minute ACCESS token lives only in this module's memory — never in
    localStorage, so a script injected into a page cannot read a saved token;
  - the long-lived REFRESH token is an HttpOnly cookie the browser sends only to
    /api/auth/* — page code (including ours) cannot read it at all;
  - a 401 → ask /api/auth/refresh once (shared by every call that failed at the
    same moment) and retry; if that fails too, the session is over → login page;
  - a stopped backend never crashes the UI → returns { _offline: true }.
*/

let accessToken = null
let refreshTimer = null
let refreshing = null
let onSignedOut = () => {}

/* AuthContext tells us what to do when the session ends. */
export function onSessionEnd(fn) { onSignedOut = fn }
export const hasAccessToken = () => !!accessToken

/* Keep a token; renew it a minute before it runs out (only while the tab is open). */
export function setSession(token, expiresIn = 900) {
  accessToken = token || null
  clearTimeout(refreshTimer)
  if (token) refreshTimer = setTimeout(() => { refreshSession() }, Math.max(30, expiresIn - 60) * 1000)
}

/* One refresh at a time; every caller waits for the same answer. */
export function refreshSession() {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const r = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin', cache: 'no-store' })
        const d = await r.json().catch(() => ({}))
        if (r.ok && d.access_token) { setSession(d.access_token, d.expires_in); return d.user }
        if (r.status === 401 || r.status === 403) setSession(null)
        return r.status === 401 || r.status === 403 ? null : undefined   // undefined = server unreachable
      } catch {
        return undefined
      } finally {
        setTimeout(() => { refreshing = null }, 0)
      }
    })()
  }
  return refreshing
}

/* Sign out on the server (ends this session, clears the cookie). */
export async function endSession() {
  setSession(null)
  try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }) } catch { /* ignore */ }
}

/* Public auth endpoints answer 401/429 as a NORMAL result (wrong recovery key,
   too many attempts) — they must not be mistaken for an expired session. */
const PASSTHRU = ['/api/auth/admin-recover']

async function send(path, options) {
  return fetch(path, {
    cache: 'no-store',
    credentials: 'same-origin',
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {}),
    },
  })
}

export async function req(path, options = {}) {
  try {
    let r = await send(path, options)
    if (PASSTHRU.some((p) => path.startsWith(p))) {
      const body = await r.json().catch(() => null)
      return body || { _error: `HTTP ${r.status}` }
    }
    if (r.status === 401) {
      const user = await refreshSession()
      if (user) r = await send(path, options)
      else if (user === null) { onSignedOut(); return { _error: 'auth' } }
      else return { _offline: true }
      if (r.status === 401) { onSignedOut(); return { _error: 'auth' } }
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
    let r = await fetch(path, { headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} })
    if (r.status === 401 && await refreshSession()) r = await fetch(path, { headers: { Authorization: `Bearer ${accessToken}` } })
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
  logoutAll: () => post('/api/auth/logout-all'),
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
  // My Zerodha — the logged-in user's OWN account only
  portfolioSummary: () => req('/api/portfolio/summary'),
  portfolioTrend: () => req('/api/portfolio/trend'),
  setupStatus: () => req('/api/setup/status'),
  dashIndices: () => req('/api/dashboard/indices'),
  dashScans: () => req('/api/dashboard/scans'),
  ocUnderlyings: () => req('/api/option-chain/underlyings'),
  journal: (q = {}) => req(`/api/journal?${new URLSearchParams(q)}`),
  calcPlans: () => req('/api/calc/plans'),
  calcPlanSave: (b) => post('/api/calc/plans', b),
  calcPlanDelete: (id) => req(`/api/calc/plans/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  calcLot: (symbol) => req(`/api/calc/lot?symbol=${encodeURIComponent(symbol)}`),
  calcPrevDay: (symbol) => req(`/api/calc/prev-day?symbol=${encodeURIComponent(symbol)}`),
  calcMargin: (legs) => post('/api/calc/margin', { legs }),
  // Stock Screener
  screenerMeta: () => req('/api/screener/meta'),
  screenerRun: (b) => post('/api/screener/run', b),
  screenerStatus: () => req('/api/screener/status'),
  screenerBuild: () => post('/api/admin/screener/build'),
  screenerScreens: () => req('/api/screener/screens'),
  screenerScreenSave: (b) => post('/api/screener/screens', b),
  screenerScreenDelete: (id) => req(`/api/screener/screens/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  panchangLocations: () => req('/api/panchang/locations'),
  panchangDay: (date, place) => req(`/api/panchang/today?${new URLSearchParams({ date: date || '', place })}`),
  panchangMonth: (ym, place) => req(`/api/panchang/month?${new URLSearchParams({ ym, place })}`),
  panchangList: (kind, year, place) => req(`/api/panchang/list?${new URLSearchParams({ kind, year, place })}`),
  panchangSpotlight: (kind, place) => req(`/api/panchang/spotlight?${new URLSearchParams({ kind, place })}`),
  panchangBrief: (place) => req(`/api/panchang/brief?${new URLSearchParams({ place })}`),
  journalAdd: (t) => post('/api/journal/trades', t),
  journalEdit: (id, t) => req(`/api/journal/trades/${id}`, { method: 'PUT', body: JSON.stringify(t) }),
  journalClose: (id, b) => post(`/api/journal/trades/${id}/close`, b),
  journalDelete: (id) => req(`/api/journal/trades/${id}`, { method: 'DELETE' }),
  journalCharges: (b) => post('/api/journal/charges', b),
  journalSettings: (b) => post('/api/journal/settings', b),
  journalImportZerodha: () => post('/api/journal/import/zerodha'),
  journalImportFile: (b) => post('/api/journal/import/file', b),
  journalImportApply: (b) => post('/api/journal/import/apply', b),
  journalExportPath: (q = {}) => `/api/journal/export.xlsx?${new URLSearchParams(q)}`,
  journalFromScan: (id) => req(`/api/journal/from-scan/${encodeURIComponent(id)}`),
  journalTeam: (q = {}) => req(`/api/admin/journal/team?${new URLSearchParams(q)}`),
  ocChain: (u, expiry = '') => req(`/api/option-chain?u=${encodeURIComponent(u)}${expiry ? `&expiry=${expiry}` : ''}`),
  adminStorage: () => req('/api/admin/storage'),
  sectorRotation: () => req('/api/markets/sector-rotation'),
  fiiDii: (date = '') => req(`/api/markets/fii-dii${date ? `?date=${encodeURIComponent(date)}` : ''}`),
  resultCalendar: () => req('/api/markets/results'),
  resultCompany: (symbol) => req(`/api/markets/results/company?symbol=${encodeURIComponent(symbol)}`),
  sectorHeatmap: (sector) => req(`/api/markets/heatmap?sector=${encodeURIComponent(sector)}`),
  sectorLeaders: (sector, capital = 0, riskPct = 1) =>
    req(`/api/markets/sector-leaders?sector=${encodeURIComponent(sector)}&capital=${Number(capital) || 0}&risk_pct=${Number(riskPct) || 1}`),
  dashSummary: () => req('/api/dashboard/summary'),
  symbols: () => req('/api/symbols'),
  // Scanner: Options Buying / Selling (intraday)
  optionScan: (side, target, symbol = '') => post('/api/scanner/options', { side, target, symbol }),
  fnoStocks: () => req('/api/scanner/options/stocks'),
  optionLatest: (side, target) => req(`/api/scanner/options/latest?side=${side}&target=${target}`),
  // Scan History (whole team)
  historyList: (month = '') => req(`/api/history/list${month ? `?month=${month}` : ''}`),
  historyItem: (id) => req(`/api/history/item?id=${encodeURIComponent(id)}`),
  historyDelete: (ids) => post('/api/admin/history/delete', { ids }),
  historyRange: (q) => req(`/api/admin/history/range?${new URLSearchParams(q)}`),
  historyLedgerPath: (q) => `/api/admin/history/ledger.xlsx?${new URLSearchParams(q)}`,
  historyCheck: (start, end, force = false) => post('/api/admin/history/check', { start, end, force }),
  historyCheckStatus: () => req('/api/admin/history/check-status'),
  lastScan: (key) => req('/api/scanner/last?key=' + encodeURIComponent(key)),
  clearLastScan: (key) => req('/api/scanner/last/clear?key=' + encodeURIComponent(key), { method: 'POST' }),
}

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

const post = (path, body) => req(path, { method: 'POST', body: JSON.stringify(body ?? {}) })

export const api = {
  health: () => req('/api/health'),
  me: () => req('/api/auth/me'),
  recoveryAvailable: () => req('/api/auth/recovery-available'),
  adminRecover: (recovery_key, new_password) => post('/api/auth/admin-recover', { recovery_key, new_password }),
  changePassword: (old_password, new_password) => post('/api/auth/change-password', { old_password, new_password }),
  // admin — team logins (screens move over later)
  adminUsers: () => req('/api/admin/users'),
}

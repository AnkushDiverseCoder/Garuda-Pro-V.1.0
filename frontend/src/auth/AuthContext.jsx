import { createContext, useContext, useState } from 'react'

/*
  Garuda Pro — authentication (server-side), ported from Garuda Investment.
  The backend checks the password and returns a signed token; we keep it in
  localStorage (same keys as the old app) and lib/api.js sends it on every call.
*/
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('garuda_user')) } catch { return null }
  })

  async function login(id, pass) {
    let data
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: id, password: pass }),
      })
      data = await r.json().catch(() => ({}))
      if (!r.ok || data.error || !data.token) {
        return { ok: false, error: data?.error || 'Login failed. Check the backend is running.' }
      }
    } catch {
      return { ok: false, error: 'Cannot reach the server. Is the backend running?' }
    }
    localStorage.setItem('garuda_token', data.token)
    localStorage.setItem('garuda_user', JSON.stringify(data.user))
    setUser(data.user)
    return { ok: true, role: data.user.role }
  }

  function logout() {
    localStorage.removeItem('garuda_token')
    localStorage.removeItem('garuda_user')
    setUser(null)
  }

  function updateUser(patch) {
    setUser((prev) => {
      const next = { ...(prev || {}), ...patch }
      try { localStorage.setItem('garuda_user', JSON.stringify(next)) } catch { /* ignore */ }
      return next
    })
  }

  return <AuthContext.Provider value={{ user, login, logout, updateUser }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

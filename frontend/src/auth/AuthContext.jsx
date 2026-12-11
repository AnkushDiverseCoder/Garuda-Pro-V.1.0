import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { endSession, onSessionEnd, refreshSession, setSession } from '@/lib/api'

/*
  Garuda Pro — sign-in state.
  The password is checked on the server, which answers with a 15-minute access
  token (kept in memory by lib/api.js) and sets a locked HttpOnly cookie that
  can only be used to get the next access token. Nothing secret is stored in
  localStorage. On page load we ask the server "is this browser still signed
  in?" (`ready` turns true when it has answered).
*/
const AuthContext = createContext(null)

// tokens from the older sign-in are no longer accepted — tidy them away
try { localStorage.removeItem('garuda_token'); localStorage.removeItem('garuda_user') } catch { /* ignore */ }

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    onSessionEnd(() => { setSession(null); setUser(null) })
    let alive = true
    refreshSession().then((u) => { if (alive) { setUser(u || null); setReady(true) } })
    return () => { alive = false }
  }, [])

  const login = useCallback(async (id, pass) => {
    let data
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: id, password: pass }),
      })
      data = await r.json().catch(() => ({}))
      if (!r.ok || data.error || !data.access_token) {
        return { ok: false, error: data?.error || 'Login failed. Check the backend is running.' }
      }
    } catch {
      return { ok: false, error: 'Cannot reach the server. Is the backend running?' }
    }
    setSession(data.access_token, data.expires_in)
    setUser(data.user)
    return { ok: true, role: data.user.role }
  }, [])

  const logout = useCallback(async () => {
    await endSession()
    setUser(null)
  }, [])

  const updateUser = useCallback((patch) => setUser((prev) => ({ ...(prev || {}), ...patch })), [])

  return <AuthContext.Provider value={{ user, ready, login, logout, updateUser }}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

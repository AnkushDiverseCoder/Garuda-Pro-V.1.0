import { api } from '@/lib/api'

/* Change my own password. Returns { ok, message }. */
export function useChangePassword() {
  return async (oldPw, newPw) => {
    const r = await api.changePassword(oldPw, newPw)
    if (!r || r._offline || r._error) return { ok: false, message: 'Could not reach the Garuda server.' }
    return { ok: !!r.ok, message: r.message || (r.ok ? 'Password changed.' : 'Could not change the password.') }
  }
}

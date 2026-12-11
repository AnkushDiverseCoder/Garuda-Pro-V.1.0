import { api } from '@/lib/api'
import { useRequest } from './useRequest'

const result = (res, fallback) => {
  if (!res || res._offline || res._error) return { ok: false, message: 'Could not reach the Garuda server.' }
  if (res.error) return { ok: false, message: res.error }
  if (res.ok === false) return { ok: false, message: res.message || fallback }
  return { ok: true, message: res.message || '' }
}

/* Admin: every team login with online status (refreshes every 30 s) + actions. */
export function useTeam() {
  const r = useRequest(() => api.adminTeam(), [], { pollMs: 30_000 })
  const after = async (res, fallback) => { const out = result(res, fallback); await r.reload({ quiet: true }); return out }
  return {
    ...r,
    users: r.data?.users || [],
    create: async (b) => after(await api.adminCreateUser(b), 'Could not create the login.'),
    resetPassword: async (id, pw) => after(await api.adminResetPassword(id, pw), 'Could not reset the password.'),
    setActive: async (id, on) => after(await api.adminSetActive(id, on), 'Could not change this login.'),
    remove: async (id) => after(await api.adminDeleteUser(id), 'Could not delete this login.'),
    setSharedKite: async (id, on) => after(await api.adminSetKiteSharing(id, on), 'Could not change Zerodha sharing.'),
  }
}

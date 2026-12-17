import { useSyncExternalStore } from 'react'
import { req } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext.jsx'
import { useShared } from './useShared'

/* Dashboard: Today's scans + this month's Scan results for ONE person
   (owner, 17 Dec 2026). Default = the person looking ('' = me); pick a team
   member's id, or 'all' for the whole team. Both cards share the same pick,
   so changing it on one card changes the other. One request (every minute)
   feeds both. Needs no Zerodha connection — it reads the saved reports. */
let picked = ''
const subs = new Set()
const setPicked = (v) => { picked = v || ''; subs.forEach((cb) => cb()) }
const subscribe = (cb) => { subs.add(cb); return () => subs.delete(cb) }

export function useScanBoard() {
  const { user } = useAuth()
  const member = useSyncExternalStore(subscribe, () => picked)
  const path = `/api/dashboard/scans${member ? `?member=${encodeURIComponent(member)}` : ''}`
  const r = useShared(`dash-scans:${user?.id || ''}:${member || 'me'}`, () => req(path), { pollMs: 60_000 })
  const d = r.data || {}
  return {
    tabs: d.tabs || [], month: d.month || null, people: d.people || [],
    member, setMember: setPicked, viewer: d.viewer || user?.id || '',
    state: r.state, error: r.error,
  }
}

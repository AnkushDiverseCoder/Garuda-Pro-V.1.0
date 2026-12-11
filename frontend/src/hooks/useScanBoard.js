import { api } from '@/lib/api'
import { useShared } from './useShared'

/* Dashboard (owner, 11 Dec 2026): the team's latest report on every option
   scan tab + this month's scan results. One request (every minute) feeds both
   cards. Needs no Zerodha connection — it reads the saved reports. */
export function useScanBoard() {
  const r = useShared('dash-scans', api.dashScans, { pollMs: 60_000 })
  return { tabs: r.data?.tabs || [], month: r.data?.month || null, state: r.state, error: r.error }
}

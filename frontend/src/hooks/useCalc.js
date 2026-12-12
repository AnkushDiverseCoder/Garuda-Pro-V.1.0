import { useCallback } from 'react'
import { api } from '@/lib/api'
import { useKiteStatus } from './useKite'
import { useRequest } from './useRequest'
import { useShared } from './useShared'

const fail = (r) => (!r || r._offline ? 'The Garuda server is not reachable.' : r._error || r.error || '')

/* My saved Calculator plans (Smart Invest / Smart Trading). A plan keeps what
   was TYPED, never the answer. save() returns { plan } or { error }. */
export function useCalcPlans(kind) {
  const r = useRequest(() => api.calcPlans(), [])
  const plans = (r.data?.plans || []).filter((p) => !kind || (p.kind || 'smart') === kind)
  const save = useCallback(async (body) => {
    const res = await api.calcPlanSave({ kind, ...body })
    const e = fail(res)
    if (!e) await r.reload({ quiet: true })
    return e ? { error: e } : res
  }, [kind, r])
  const remove = useCallback(async (id) => {
    const e = fail(await api.calcPlanDelete(id))
    if (!e) await r.reload({ quiet: true })
    return e
  }, [r])
  return { plans, save, remove, state: r.state }
}

/* My Trade Journal capital, risk % and real win rate — defaults for the
   trading calculators (null until loaded / when there are no trades). */
export function useMyTradingNumbers() {
  const r = useShared('calc:journal', () => api.journal({}))
  const s = r.data?.meta?.settings || {}
  const st = r.data?.stats || {}
  return {
    capital: s.capital || null, riskPct: s.risk_pct || null,
    winRate: st.closed ? st.win_rate : null, closed: st.closed || 0,
    avgWin: st.avg_win || null, avgLoss: st.avg_loss || null,
  }
}

/* One-shot Zerodha look-ups (lot size, yesterday's candle, basket margin).
   Each returns the server's answer ({ error } when Zerodha is not connected). */
export const calcLot = (symbol) => api.calcLot(symbol)
export const calcPrevDay = (symbol) => api.calcPrevDay(symbol)
export const calcMargin = (legs) => api.calcMargin(legs)

/* Option chain premiums for the payoff builder (only when Zerodha is on). */
export function useChainPremiums(u, expiry) {
  const { connected } = useKiteStatus()
  const r = useRequest(() => api.ocChain(u, expiry), [u, expiry], { enabled: connected && !!u })
  return { chain: r.data?.rows ? r.data : null, connected, state: r.state, error: r.error || r.data?.error, reload: r.reload }
}
export { journalCharges as calcCharges } from './useJournal'

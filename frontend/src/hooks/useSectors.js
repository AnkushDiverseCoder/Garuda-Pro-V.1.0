import { useMemo, useState } from 'react'
import { api } from '@/lib/api'
import { judge } from '@/lib/sectorAdvice'
import { useKiteStatus } from './useKite'
import { useRequest } from './useRequest'
import { useShared } from './useShared'

/*
  Sectors page data — the ONE place this logic lives.
  The server keeps the rotation picture 4 minutes; we ask every 2 minutes
  (as the old page did). Nothing is fetched until Zerodha is connected.
*/

/* Ladder of all sectors, each with its place and its "what to do" verdict. */
export function useSectorRotation() {
  const { connected } = useKiteStatus()
  const r = useShared('sector-rotation', api.sectorRotation, { enabled: connected, pollMs: 120_000 })
  const sectors = useMemo(
    () => (r.data?.sectors || []).map((s, i) => ({ ...s, pos: i + 1, verdict: judge(s, i + 1) })),
    [r.data],
  )
  return {
    state: r.state, error: r.error, reload: r.reload,
    sectors, alerts: r.data?.alerts || [], nifty: r.data?.nifty || null, asOf: r.data?.as_of_ist || '',
  }
}

/* The strongest money-in and money-out sectors (dashboard card). Only sectors the
   ladder itself marks MONEY IN / MONEY OUT, ordered by the 5-day move against NIFTY. */
export function useSectorMoney(limit = 3) {
  const { sectors, state, error, asOf } = useSectorRotation()
  const pick = (flow, dir) => sectors.filter((s) => s.flow === flow).sort((a, b) => dir * (b.rs_5d - a.rs_5d)).slice(0, limit)
  return { moneyIn: pick('in', 1), moneyOut: pick('out', -1), ready: sectors.length > 0, state, error, asOf }
}

/* One sector's stocks by today's change (refreshed every 15 s while open). */
export function useSectorHeatmap(sectorKey) {
  const { connected } = useKiteStatus()
  const r = useRequest(() => api.sectorHeatmap(sectorKey), [sectorKey], { enabled: connected && !!sectorKey, pollMs: 15_000 })
  return { ...r, stocks: r.data?.stocks || [] }
}

/* Capital + risk % for position sizing, remembered on this device. */
const CAP_KEY = 'garuda_capital'
const RISK_KEY = 'garuda_risk_pct'
const read = (k, d) => { try { return localStorage.getItem(k) || d } catch { return d } }

export function useSizing() {
  const [capital, setCapitalState] = useState(() => read(CAP_KEY, '500000'))
  const [riskPct, setRiskState] = useState(() => read(RISK_KEY, '1'))
  const save = (k, v, set) => { set(v); try { localStorage.setItem(k, v) } catch { /* ignore */ } }
  return {
    capital, riskPct,
    setCapital: (v) => save(CAP_KEY, v, setCapitalState),
    setRiskPct: (v) => save(RISK_KEY, v, setRiskState),
  }
}

/* A sector's strongest stocks, scored 0–100, with entry/stop/targets and the
   quantity for this capital. `applied` = the capital/risk the list was sized for. */
export function useSectorLeaders(sectorKey, applied) {
  const { connected } = useKiteStatus()
  const r = useRequest(() => api.sectorLeaders(sectorKey, applied.capital, applied.riskPct),
    [sectorKey, applied.capital, applied.riskPct], { enabled: connected && !!sectorKey })
  const stocks = r.data?.stocks || []
  return { ...r, stocks, counted: r.data?.counted ?? 0, skipped: r.data?.skipped || [], tradable: stocks.filter((s) => s.trade).length }
}

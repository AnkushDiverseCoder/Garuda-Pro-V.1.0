import { useEffect, useState } from 'react'
import { api, req } from '@/lib/api'
import { computeTrend, marketStatus } from '@/lib/market'
import { quoteOfTheDay } from '@/lib/motivation'
import { useKiteStatus } from './useKite'
import { useShared } from './useShared'

/*
  Shared market data + logic hooks — the ONE place each piece of logic lives.
  Widgets read data only through these hooks. LIVE from Zerodha (old Garuda
  logic on the server): one request feeds every widget that needs it.
  Not connected → nothing is fetched and every figure is null ("—"):
  the screen never shows a made-up number.
  Every hook returns { data, isDummy, live }.
*/
const INDEX_NAMES = ['NIFTY 50', 'BANK NIFTY', 'FIN NIFTY', 'NIFTY MIDCAP', 'SENSEX', 'NIFTY IT']

function useLiveIndices() {
  const { connected } = useKiteStatus()
  return useShared('dash-indices', api.dashIndices, { enabled: connected, pollMs: 15_000 })
}
function useLiveMarket() {
  const { connected } = useKiteStatus()
  return useShared('dash-summary', api.dashSummary, { enabled: connected, pollMs: 60_000 })
}

/* Index tiles. Before live data arrives every tile shows its name and "—". */
export function useIndices() {
  const r = useLiveIndices()
  const got = (r.data?.indices || []).filter((i) => i.nm !== 'INDIA VIX')
  const data = got.length ? got : INDEX_NAMES.map((nm) => ({ nm, px: null, ch: null, pct: null }))
  return { data, isDummy: false, live: got.length > 0, phase: r.data?.phase || null, state: r.state }
}

export function useVix() {
  const r = useLiveIndices()
  const v = (r.data?.indices || []).find((i) => i.nm === 'INDIA VIX')
  return { data: { value: v?.px ?? null, ch: v?.ch ?? null, pct: v?.pct ?? null }, isDummy: false, live: !!v }
}

export function useBreadth() {
  const m = useLiveMarket().data?.market
  const b = m?.breadth
  return {
    data: b ? { adv: b.advances, dec: b.declines, unch: b.unchanged, universe: `of ${b.total} ${m.universe} stocks` }
      : { adv: null, dec: null, unch: null, universe: 'Waiting for live data' },
    isDummy: false, live: !!b,
  }
}

export function usePcr() {
  const p = useLiveMarket().data?.market?.pcr
  return { data: p ? { value: p.value, expiry: p.expiry, strikes: p.strikes, label: p.label } : { value: null, expiry: '—', strikes: 0 }, isDummy: false, live: !!p }
}

export function useMovers(kind = 'gainers', limit = 5) {
  const m = useLiveMarket().data?.market
  const rows = (kind === 'losers' ? m?.losers : m?.gainers) || []
  return { data: rows.slice(0, limit), isDummy: false, live: !!m, universe: m?.movers_universe ? `${m.movers_universe} universe` : '' }
}

/* Market Trend score = breadth + NIFTY move + PCR (recipe in lib/market.js).
   Needs live breadth and NIFTY; PCR is left out (and said so) if unavailable. */
export function useMarketTrend() {
  const { data: breadth } = useBreadth()
  const { data: indices } = useIndices()
  const { data: pcr } = usePcr()
  const nifty = indices.find((i) => i.nm === 'NIFTY 50')
  if (breadth.adv == null || nifty?.pct == null) return { data: { score: null, label: 'Waiting for live data', parts: [] }, isDummy: false, live: false }
  return { data: computeTrend(breadth, nifty.pct, pcr.value), isDummy: false, live: true }
}

/* Is the dashboard live right now, and which part of the trading day is it? */
export function useLiveState() {
  const { connected } = useKiteStatus()
  const r = useLiveIndices()
  return { connected, phase: r.data?.phase || null }
}

/* Live clock (IST) — ticks every `ms` */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setNow(new Date()), ms); return () => clearInterval(id) }, [ms])
  return now
}

/* NSE session status (open / auction / F&O only / closed) — pure clock maths */
export function useMarketSession() {
  const now = useNow(1000)
  return { data: { ...marketStatus(now), now }, isDummy: false }
}

/* Market Session card extras: NIFTY day (open/high/low/gap), opening range,
   next expiry, next trading day / holiday, last session when closed.
   The calendar part works without Zerodha; the rest needs it. */
export function useSessionInfo() {
  const r = useShared('dash-session', () => req('/api/dashboard/session'), { pollMs: 30_000 })
  return { data: r.data, state: r.state, isDummy: false, live: !!r.data?.connected }
}

export const useQuoteOfTheDay = () => ({ data: quoteOfTheDay(), isDummy: false })

import { useEntryScan } from './useEntryScan'

/*
  My Analysis → Part 2 button "Early reversal" (owner, 20 Dec 2026; ON TRIAL) — the ONE place this
  logic lives on the screen side (server: backend/reversal_scan.py, run inside the daily Part 2 scan,
  so it reads the same shared request and the same candles).
  Setup (daily chart): Red touched 25 or below, a bullish divergence (lower price low, higher Red low),
  Red came out of the zone with Red > Green > Blue, while the price is still below the KISS line.
*/
export const REV_TEST = 'Tested 2012–2026 on the Strong list (daily chart): 3,146 trades, 38% won, +0.41R a trade at the 1:3 target (+0.52R at 1:5), typical hold 15 days.'

export const REV_STATUS = {
  open: { label: 'Running', tone: 'neutral' },
  target3: { label: '1:3 reached', tone: 'success' },
  target5: { label: '1:5 reached', tone: 'success' },
  stop_hit: { label: 'Stop hit', tone: 'danger' },
}

export function useEarlyReversal() {
  const s = useEntryScan('daily')
  const all = s.rows.filter((x) => x.rev).map((x) => ({ ...x.rev, symbol: x.symbol, company: x.company, industry: x.industry }))
  all.sort((a, b) => a.ago - b.ago || a.symbol.localeCompare(b.symbol))
  const fresh = all.filter((x) => x.fresh && x.status === 'open')
  return {
    state: s.state, building: s.building, builtAt: s.builtAt, error: s.error,
    scanned: s.rows.length, ready: s.rows.some((x) => 'rev' in x),
    fresh, rows: all,
  }
}

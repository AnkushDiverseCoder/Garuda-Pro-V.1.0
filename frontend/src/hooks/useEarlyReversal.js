import { useEffect, useMemo } from 'react'
import { req } from '@/lib/api'
import { useShared } from './useShared'
import { useEntryScan, useScanBase } from './useEntryScan'

/*
  My Analysis → Part 2 choice ② "Early Reversal" (owner, 20 Dec 2026; ON TRIAL) — the ONE place this
  logic lives on the screen side (server: backend/reversal_scan.py, run inside the daily Part 2 scan,
  so it reads the same shared request, the same candles and the same stock-list choice).
  Setup (daily chart): Red touched 25 or below, a bullish divergence (lower price low, higher Red low),
  Red came out of the zone with Red > Green > Blue, while the price is still below the KISS line.
*/
export const REV_TEST = 'Tested 2012–2026 on the Strong list (daily chart): 3,146 trades, 38% won, +0.41R a trade at the 1:3 target (+0.52R at 1:5), typical hold 15 days.'

export const REV_STATUS = {
  new: { label: 'New', tone: 'butter', group: 'new' },
  open: { label: 'Running', tone: 'neutral', group: 'running' },
  target3: { label: '1:3 reached', tone: 'success', group: 'target' },
  target5: { label: '1:5 reached', tone: 'success', group: 'target' },
  stop_hit: { label: 'Stop hit', tone: 'danger', group: 'stop' },
  time: { label: '120 days — closed', tone: 'muted', group: 'stop' },
}
export const REV_FILTERS = [['new', 'New'], ['running', 'Running'], ['target', 'Target hit'], ['stop', 'Stop hit'], ['all', 'All']]

export const revStatus = (rev) => (rev.fresh && rev.status === 'open' ? REV_STATUS.new : REV_STATUS[rev.status] || REV_STATUS.open)

/* f = { status, q, price } */
export function useEarlyReversal(f = { status: 'all', q: '', price: '' }) {
  const b = useScanBase('daily')
  const ready = b.scan.rows.some((x) => 'rev' in x)
  const withRev = useMemo(() => b.base.filter((x) => x.rev), [b.base])
  const counts = useMemo(() => {
    const c = { new: 0, running: 0, target: 0, stop: 0, all: withRev.length }
    withRev.forEach((x) => { c[revStatus(x.rev).group] += 1 })
    return c
  }, [withRev])
  const q = (f.q || '').trim().toLowerCase()
  const shown = useMemo(() => withRev
    .filter((x) => f.status === 'all' || revStatus(x.rev).group === f.status)
    .filter((x) => !f.price || x.price_tag === f.price)
    .filter((x) => !q || x.symbol.toLowerCase().includes(q) || (x.company || '').toLowerCase().includes(q))
    .sort((a, z) => a.rev.ago - z.rev.ago || a.symbol.localeCompare(z.symbol)), [withRev, f.status, f.price, q])
  // too little history: the check needs about a year of daily candles (the KISS line is a 200-day average)
  const young = useMemo(() => b.base.filter((x) => x.rev_short), [b.base])
  return { ...b, ready, counts, shown, young }
}

/* the count for the Part 2 choice card: new signals in the shared Strong NIFTY 500 + IPO scan */
export function useReversalCount() {
  const s = useEntryScan('daily')
  const ready = s.rows.some((x) => 'rev' in x)
  return { ready, n: s.rows.filter((x) => x.rev && x.rev.fresh && x.rev.status === 'open').length, building: s.building }
}

/* Live score (server: reversal_scan.score) — every signal of the shared scan from its start day,
   followed to its exit: stop −1R, 1:5 +5R, 120 trading days at that close. */
export function useReversalScore() {
  const r = useShared('analysis:entry:reversal-score', () => req('/api/analysis/entry/reversal-score'))
  const builtAt = useEntryScan('daily').builtAt
  useEffect(() => { if (builtAt) r.reload({ quiet: true }) }, [builtAt]) // eslint-disable-line react-hooks/exhaustive-deps
  const d = r.data || {}
  const signals = d.signals || []
  const cl = signals.filter((s) => s.status !== 'open' && s.r != null)
  const won = cl.filter((s) => s.r > 0).length
  const total = cl.reduce((a, s) => a + s.r, 0)
  const op = signals.filter((s) => s.status === 'open' && s.r != null)
  return {
    state: r.state, since: d.since || '', updated: d.updated || '', signals,
    sum: { n: signals.length, closed: cl.length, open: signals.length - cl.length, won,
      winPct: cl.length ? Math.round((won / cl.length) * 100) : null, avgR: cl.length ? total / cl.length : null, totalR: total,
      openR: op.length ? op.reduce((a, s) => a + s.r, 0) / op.length : null },
  }
}

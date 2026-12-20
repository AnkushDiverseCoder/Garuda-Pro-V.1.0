import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { req } from '@/lib/api'
import { useShared } from './useShared'
import { useEntryScan, useScanBase } from './useEntryScan'

/*
  My Analysis → Part 2 choice ③ "Family Agrees" (owner, 20 Dec 2026; ON TRIAL) — the ONE place this
  logic lives on the screen side (server: backend/family_scan.py, run inside the daily Part 2 scan for
  RSI 9 and RSI 14). Grandfather = monthly RSI, Father = weekly RSI, Son = daily RSI (closed candles).
*/
export const GFS_TEST = {
  9: { dip: [1278, 30, 1.05], mom: [2662, 35, 0.89], score: { trades: 3940, won: 33, r: 0.94 } },
  14: { dip: [618, 29, 0.96], mom: [2158, 34, 1.06], score: { trades: 2776, won: 33, r: 1.04 } },
}
export const gfsTestLine = (n) => {
  const t = GFS_TEST[n]
  return `Tested 2017–2026 on the Strong list (RSI ${n}): dip buy +${t.dip[2].toFixed(2)}R a trade (${t.dip[0].toLocaleString('en-IN')} trades, ${t.dip[1]}% won), momentum buy +${t.mom[2].toFixed(2)}R (${t.mom[0].toLocaleString('en-IN')} trades, ${t.mom[1]}% won). Both halves positive.`
}

export const GFS_STATE = {
  dip: { label: 'DIP BUY', tone: 'success', group: 'buy', text: 'The family agrees and the Son came back above 45 after a dip — the best entry in the test.' },
  mom: { label: 'MOMENTUM BUY', tone: 'success', group: 'buy', text: 'The family agrees and the Son crossed above 60.' },
  ready: { label: 'Get ready', tone: 'butter', group: 'ready', text: 'The family agrees and the Son is at 60 or below — a dip buy (back above 45) or a momentum buy (above 60) may come.' },
  running: { label: 'Running — do not chase', tone: 'muted', group: 'running', text: 'The family agrees and the Son is above 60, but there is no fresh signal. Wait for the next dip.' },
  wait: { label: 'Wait — family does not agree', tone: 'sand', group: 'wait', text: 'The Grandfather or the Father is below 60.' },
  avoid: { label: 'Avoid', tone: 'danger', group: 'avoid', text: 'All three below 40 — do not buy (this is not a short signal).' },
}
export const GFS_FILTERS = [['buy', 'Buy'], ['ready', 'Get ready'], ['running', 'Running'], ['wait', 'Wait'], ['avoid', 'Avoid'], ['all', 'All']]
export const GFS_TRACK = {
  open: { label: 'Trade open', tone: 'neutral' },
  stop_hit: { label: 'Stop hit', tone: 'danger' },
  exit_father: { label: 'Exit — weekly RSI below 60', tone: 'danger' },
}
/* RSI zone of one family member: bull ≥ 60, bear < 40, else undecided */
export const zone = (v) => (v == null ? { tone: 'muted', word: '—' } : v >= 60 ? { tone: 'success', word: 'Bull' } : v < 40 ? { tone: 'danger', word: 'Bear' } : { tone: 'muted', word: 'Undecided' })

/* the RSI setting — 9 (default) or 14, saved on this device */
const RKEY = 'garuda:gfs-rsi'
let rsiNow = (() => { try { return localStorage.getItem(RKEY) === '14' ? 14 : 9 } catch { return 9 } })()
const rsiSubs = new Set()
export function useGfsRsi() {
  const n = useSyncExternalStore((cb) => { rsiSubs.add(cb); return () => rsiSubs.delete(cb) }, () => rsiNow)
  const set = (v) => {
    rsiNow = Number(v) === 14 ? 14 : 9
    try { localStorage.setItem(RKEY, String(rsiNow)) } catch { /* private mode */ }
    rsiSubs.forEach((f) => f())
  }
  return [n, set]
}

/* f = { status, q, price } */
export function useFamily(f = { status: 'all', q: '', price: '' }) {
  const b = useScanBase('daily')
  const [n] = useGfsRsi()
  const ready = b.scan.rows.some((x) => 'gfs' in x)
  const withF = useMemo(() => b.base.filter((x) => x.gfs?.[n]).map((x) => ({ ...x, g: x.gfs[n] })), [b.base, n])
  const young = useMemo(() => (ready ? b.base.filter((x) => 'gfs' in x && !x.gfs?.[n]) : []), [b.base, n, ready])
  const counts = useMemo(() => {
    const c = { buy: 0, ready: 0, running: 0, wait: 0, avoid: 0, all: withF.length }
    withF.forEach((x) => { const g = GFS_STATE[x.g.state]?.group; if (g) c[g] += 1 })
    return c
  }, [withF])
  const order = { buy: 0, ready: 1, running: 2, wait: 3, avoid: 4 }
  const q = (f.q || '').trim().toLowerCase()
  const shown = useMemo(() => withF
    .filter((x) => f.status === 'all' || GFS_STATE[x.g.state]?.group === f.status)
    .filter((x) => !f.price || x.price_tag === f.price)
    .filter((x) => !q || x.symbol.toLowerCase().includes(q) || (x.company || '').toLowerCase().includes(q))
    .sort((a, z) => (order[GFS_STATE[a.g.state]?.group] ?? 9) - (order[GFS_STATE[z.g.state]?.group] ?? 9)
      || (a.g.entry?.ago ?? 999) - (z.g.entry?.ago ?? 999) || (z.g.gf ?? 0) - (a.g.gf ?? 0) || a.symbol.localeCompare(z.symbol)), [withF, f.status, f.price, q]) // eslint-disable-line react-hooks/exhaustive-deps
  return { ...b, n, ready, counts, shown, young }
}

/* the count for the Part 2 choice card: fresh buys in the shared Strong scan, on this device's RSI setting */
export function useFamilyCount() {
  const s = useEntryScan('daily')
  const [n] = useGfsRsi()
  const ready = s.rows.some((x) => 'gfs' in x)
  return { ready, n: s.rows.filter((x) => ['dip', 'mom'].includes(x.gfs?.[n]?.state)).length, rsi: n }
}

/* Live score (server: family_scan.score) — every signal of the shared scan, both settings, followed to its exit */
export function useFamilyScore() {
  const r = useShared('analysis:entry:family-score', () => req('/api/analysis/entry/family-score'))
  const builtAt = useEntryScan('daily').builtAt
  useEffect(() => { if (builtAt) r.reload({ quiet: true }) }, [builtAt]) // eslint-disable-line react-hooks/exhaustive-deps
  const d = r.data || {}
  const signals = d.signals || []
  const sum = {}
  ;[9, 14].forEach((n) => {
    const x = signals.filter((s) => s.rsi === n)
    const cl = x.filter((s) => s.status !== 'open' && s.r != null)
    const op = x.filter((s) => s.status === 'open' && s.r != null)
    const won = cl.filter((s) => s.r > 0).length
    const total = cl.reduce((a, s) => a + s.r, 0)
    sum[`gfs${n}`] = {
      n: x.length, closed: cl.length, won, winPct: cl.length ? Math.round((won / cl.length) * 100) : null,
      avgR: cl.length ? total / cl.length : null, totalR: total, open: x.length - cl.length,
      openR: op.length ? op.reduce((a, s) => a + s.r, 0) / op.length : null,
    }
  })
  return { state: r.state, since: d.since || '', updated: d.updated || '', signals: signals.map((s) => ({ ...s, pair: `gfs${s.rsi}` })), sum }
}

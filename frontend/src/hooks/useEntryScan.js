import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { req } from '@/lib/api'
import { useShared } from './useShared'
import { useAnalysisStars, useIpoPeriod } from './useQualityList'

/*
  My Analysis → Part 2 entry scan (momentum method, ON TRIAL from 13 Dec 2026) —
  the ONE place this logic lives (server: backend/entry_scan.py). To remove Part 2,
  delete this file and widgets/entry-scan/ (see entry_scan.py for the full list).
  Every timeframe pair is one config row below; the widget is the same for all three.
*/
/* Part 2 scans two pairs. Daily → 75 min was taken off the scan (owner, 19 Dec 2026: never tested);
   it stays in ALL_PAIRS only so stocks already bought on it in Part 3 still show the right labels. */
export const ALL_PAIRS = [
  { key: 'mw', group: 'daily', label: 'Investing', tf: 'Monthly → Weekly', hi: 'Monthly', lo: 'Weekly', unit: 'week', tvTf: 'weekly',
    note: 'Monthly momentum decides the quantity, the weekly chart gives the entry. Scanned once a day after the close.',
    tested: 'Tested 2014–2026 on the Strong list: 795 trades, 52% won, +1.31R a trade on average, typical hold 38 weeks — the best of the three.',
    score: { trades: 795, won: 52, r: 1.31 },
    test: { pullback: [494, 53, 1.40, '52 weeks'], aggressive: [41, 41, 1.28, '17 weeks'], small: [260, 52, 1.15, '20 weeks'] } },
  { key: 'wd', group: 'daily', label: 'Swing', tf: 'Weekly → Daily', hi: 'Weekly', lo: 'Daily', unit: 'day', tvTf: 'daily',
    note: 'Weekly momentum decides the quantity, the daily chart gives the entry. Scanned once a day after the close.',
    tested: 'Tested 2014–2026 on the Strong list: 3,798 trades, 38% won, +0.65R a trade on average, typical hold 32 days. Weekly only STARTED was the weakest — keep those very small.',
    score: { trades: 3798, won: 38, r: 0.65 },
    test: { pullback: [1703, 43, 0.84, '50 days'], aggressive: [279, 37, 0.79, '25 days'], small: [1816, 33, 0.45, '23 days'] } },
  { key: 'd75', group: 'd75', label: 'Short swing', tf: 'Daily → 75 min', hi: 'Daily', lo: '75-minute', unit: 'candle', tvTf: '75',
    note: 'Daily momentum decides the quantity, the 75-minute chart gives the entry. Press “Scan now” during the day.',
    tested: 'NOT tested — taken off the Part 2 scan.', test: null, retired: true },
  /* Part 2 choice ② Early Reversal (owner, 20 Dec 2026; backend/reversal_scan.py) — its own screen,
     listed here so Part 3 knows its labels; not one of the Trend Pullback timeframe tabs. */
  { key: 'rev', group: 'daily', label: 'Early Reversal', tf: 'Daily chart', hi: 'Daily', lo: 'Daily', unit: 'day', tvTf: 'daily', own: true,
    note: 'Price still falling, the daily chart shows a possible turn up. Small quantity (33%), stop below the panic low.',
    tested: 'Tested 2012–2026 on the Strong list (daily chart): 3,146 trades, 38% won, +0.41R a trade at the 1:3 target (+0.52R at 1:5), typical hold 15 days.',
    score: { trades: 3146, won: 38, r: 0.41 } },
  /* Part 2 choice ③ Family Agrees (owner, 20 Dec 2026; backend/family_scan.py): Grandfather = monthly RSI,
     Father = weekly RSI, Son = daily RSI; exit when the Father falls below 60. */
  { key: 'gfs', group: 'daily', label: 'Family Agrees', tf: 'Monthly · Weekly · Daily RSI', hi: 'Weekly', lo: 'Daily', unit: 'day', tvTf: 'daily', own: true,
    note: 'Grandfather (monthly) and Father (weekly) RSI at 60 or above; the Son (daily) gives the entry.',
    tested: 'Tested 2017–2026 on the Strong list (RSI 9): dip buy +1.05R a trade (1,278 trades, 30% won), momentum buy +0.89R (2,662, 35%).' },
]
export const ENTRY_PAIRS = ALL_PAIRS.filter((p) => !p.retired && !p.own)
export const REV_PAIR = ALL_PAIRS.find((p) => p.key === 'rev')
export const GFS_PAIR = ALL_PAIRS.find((p) => p.key === 'gfs')

/* Test result for one entry type (backtests/myanalysis_bt/part2_refine_bt.py, Strong list,
   2014 → Oct 2026, the live exit rules). R = the money risked on the trade (buy − stop). */
export function testLine(cfg, kind) {
  const t = cfg.test?.[kind]
  if (!t) return ''
  const [n, win, r, hold] = t
  return `${n.toLocaleString('en-IN')} trades, ${win}% won, +${r.toFixed(2)}R a trade on average (R = the money at risk), typical hold ${hold}.`
}

export const HTF = {
  confirmed: { label: 'CONFIRMED', tone: 'success', qty: 'Full quantity' },
  started: { label: 'STARTED', tone: 'butter', qty: 'Small quantity (33%)' },
  down: { label: 'DOWN', tone: 'danger', qty: 'Stay away' },
  resting: { label: 'Resting above 50', tone: 'sand', qty: 'Hold open trades · no new entry' },
  mixed: { label: 'Not ready', tone: 'muted', qty: 'No trade' },
  none: { label: 'No data', tone: 'muted', qty: 'No trade' },
}

export const STATUS = {
  entry: { label: 'ENTRY', tone: 'success', group: 'entry', text: 'All conditions met on the last closed candle — see the trade plan.' },
  pullback: { label: 'Pullback running — get ready', tone: 'butter', group: 'ready', text: 'Momentum is dipping but still above 50. Buy when Fast > Signal > Slow comes back with the trend filter open.' },
  gate_closed: { label: 'Trend filter closed', tone: 'sand', group: 'wait', text: 'Momentum has turned up, but the price is below the 200 EMA and the short-term trend is not up yet.' },
  running: { label: 'Running up — wait for a pullback', tone: 'muted', group: 'wait', text: 'Already moving up above 50. Do not chase; wait for the next dip.' },
  deep_dip: { label: 'Deep dip (below 50)', tone: 'warning', group: 'wait', text: 'The dip went below 50. Only an aggressive entry (higher CONFIRMED, turn below 50) is allowed from here.' },
  no_trade: { label: 'No trade', tone: 'muted', group: 'none', text: 'Higher-timeframe momentum is not Fast > Signal > Slow.' },
  exit: { label: 'Higher momentum below 50 — exit / stay away', tone: 'danger', group: 'exit', text: 'Fast and Signal are both below 50 on the higher timeframe.' },
}

export const KINDS = {
  pullback: 'Pullback buy (dip stayed above 50)',
  aggressive: 'Aggressive entry (turn below 50)',
  small: 'Small entry (higher only STARTED)',
}

export const TRACK = {
  open: { label: 'Trade open', tone: 'neutral' },
  stop_hit: { label: 'Stop hit', tone: 'danger' },
  target5: { label: '1:5 target reached', tone: 'success' },
  exit_htf: { label: 'Exit — higher momentum fell below 50', tone: 'danger' },
  exit_trend: { label: 'Exit — weekly trend turned down', tone: 'danger' },
  old: { label: 'Old signal', tone: 'muted' },
}

/* scope '' = the shared scan of every Strong company (NIFTY 500 + IPOs);
   'stars' = my own scan of only the stocks I starred in Part 1, any grade (owner, 19 Dec 2026). */
export function useEntryScan(group, scope = '') {
  const sc = scope === 'stars' ? '&scope=stars' : ''
  const r = useShared(`analysis:entry:${group}${sc ? ':stars' : ''}`, () => req(`/api/analysis/entry?group=${group}${sc}`))
  const d = r.data || {}
  const building = !!d.building

  useEffect(() => {
    if (!building) return undefined
    const id = setTimeout(() => r.reload({ quiet: true }), 4000)
    return () => clearTimeout(id)
  }, [building, d, r.reload]) // eslint-disable-line react-hooks/exhaustive-deps

  const [note, setNote] = useState('')
  const scan = async () => {
    setNote('')
    const res = await req(`/api/analysis/entry/scan?group=${group}${sc}`, { method: 'POST', body: '{}' })
    if (res && !res.started && res.note) setNote(res.note)
    await r.reload({ quiet: true })
  }
  return {
    state: r.state, error: r.error || d.error || '', note, scan, building, reload: r.reload, market: d.market || null,
    done: d.done || 0, total: d.total || 0, rows: d.rows || [], builtAt: d.built_at || '', failed: d.failed || [],
  }
}

/* Which stocks Part 2 shows (owner, 19–20 Dec 2026): Strong NIFTY 500 · Strong IPOs · my stars, and inside
   my stars All / NIFTY 500 / IPOs. ONE choice shared by every Part 2 scan (Trend Pullback, Early Reversal),
   so it stays the same when the person switches between them. */
let scopeNow = { scope: 'n500', from: 'all' }
const scopeSubs = new Set()
export function useScanScope() {
  const s = useSyncExternalStore((cb) => { scopeSubs.add(cb); return () => scopeSubs.delete(cb) }, () => scopeNow)
  const set = (k) => (v) => { scopeNow = { ...scopeNow, [k]: v }; scopeSubs.forEach((f) => f()) }
  return { scope: s.scope, from: s.from, setScope: set('scope'), setFrom: set('from') }
}

/* a row belongs to the NIFTY 500 list (older scans have no n500 flag: then "not from the IPO list") */
export const inN500 = (x) => (x.n500 ?? !x.ipo)

/* The rows of the chosen stock list for one scan group — the shared logic of every Part 2 scan screen. */
export function useScanBase(group = 'daily') {
  const sc = useScanScope()
  const { scope, from } = sc
  const shared = useEntryScan(group, '')
  const mineScan = useEntryScan(group, scope === 'stars' ? 'stars' : '')
  const scan = scope === 'stars' ? mineScan : shared
  const ipoP = useIpoPeriod()
  const starsApi = useAnalysisStars()
  const { stars } = starsApi
  const n500Rows = useMemo(() => shared.rows.filter((x) => x.n500_strong ?? inN500(x)), [shared.rows])
  const ipoRows = useMemo(() => ipoP.filter(shared.rows.filter((x) => x.ipo_strong ?? x.ipo)), [shared.rows, ipoP.period, ipoP.range.from, ipoP.range.to]) // eslint-disable-line react-hooks/exhaustive-deps
  const starFrom = { all: mineScan.rows.length, n500: mineScan.rows.filter(inN500).length, ipo: mineScan.rows.filter((x) => x.ipo).length }
  const base = useMemo(() => (scope === 'n500' ? n500Rows : scope === 'ipo' ? ipoRows
    : mineScan.rows.filter((x) => from === 'all' || (from === 'ipo' ? x.ipo : inN500(x)))), [scope, from, n500Rows, ipoRows, mineScan.rows])
  const starKey = stars.join(',')
  // my stars changed → the server re-scans them on the next look
  useEffect(() => { if (scope === 'stars') scan.reload({ quiet: true }) }, [starKey, scope]) // eslint-disable-line react-hooks/exhaustive-deps
  const what = scope === 'stars' ? `of my starred stocks${from === 'all' ? '' : from === 'ipo' ? ' (IPOs)' : ' (NIFTY 500)'}`
    : scope === 'ipo' ? `Strong IPOs (${ipoP.label.toLowerCase()})` : 'Strong NIFTY 500 companies'
  return { ...sc, shared, mineScan, scan, base, n500Rows, ipoRows, starFrom, what, ipoLabel: ipoP.label, market: scan.market || shared.market, ...starsApi }
}

/* Market quantity rule (owner, 19 Dec 2026; backtests/myanalysis_bt/part2_market_bt.py):
   while the NIFTY 50 monthly lines are bearish, take HALF of the usual quantity. */
export function qtyNow(qty, market) {
  if (!market?.half) return qty === 'Full' ? 'Full' : qty
  return qty === 'Full' ? 'Half (50%) — market down' : qty === '33%' ? '16% (half of 33%) — market down' : qty
}

/* Shares line (owner, 19 Dec 2026): each person types their trading capital once (saved in this
   browser only); every plan risks 1% of it. Shares = capital × 1% × size ÷ (buy − stop),
   size = Full 100% / STARTED 33%, halved while the market rule says half. */
export const RISK_PCT = 1
const CKEY = 'garuda:capital'
let capital = (() => { try { return Number(localStorage.getItem(CKEY)) || 0 } catch { return 0 } })()
const capSubs = new Set()
export function useCapital() {
  const c = useSyncExternalStore((cb) => { capSubs.add(cb); return () => capSubs.delete(cb) }, () => capital)
  const setCapital = (v) => {
    capital = Math.max(0, Math.round(Number(v) || 0))
    try { localStorage.setItem(CKEY, String(capital)) } catch { /* private mode */ }
    capSubs.forEach((f) => f())
  }
  return [c, setCapital]
}
export function sharesFor(e, cap, market) {
  const gap = (e?.price ?? 0) - (e?.stop ?? 0)
  if (!cap || !(gap > 0)) return null
  const size = (e.qty === 'Full' ? 1 : (parseFloat(e.qty) || 100) / 100) * (market?.half ? 0.5 : 1)
  const shares = Math.floor((cap * RISK_PCT / 100) * size / gap)
  return { shares, money: shares * e.price, loss: shares * gap }
}

/* Live score (owner, 19 Dec 2026; server: entry_scan.score). Every entry of the shared scan
   since 19 Dec 2026 is written down once and followed to its exit — nobody picks or drops signals.
   Returns the signals and, per pair, { n, closed, won, winPct, avgR, totalR, open, openR }. */
export function useEntryScore() {
  const r = useShared('analysis:entry:score', () => req('/api/analysis/entry/score'))
  const builtAt = useEntryScan('daily').builtAt          // same shared request as the scan itself
  useEffect(() => { if (builtAt) r.reload({ quiet: true }) }, [builtAt]) // eslint-disable-line react-hooks/exhaustive-deps
  const d = r.data || {}
  const signals = d.signals || []
  const sum = {}
  ENTRY_PAIRS.forEach(({ key }) => {
    const x = signals.filter((s) => s.pair === key)
    const cl = x.filter((s) => s.status !== 'open' && s.r != null)
    const op = x.filter((s) => s.status === 'open' && s.r != null)
    const won = cl.filter((s) => s.r > 0).length
    const total = cl.reduce((a, s) => a + s.r, 0)
    sum[key] = {
      n: x.length, closed: cl.length, won, winPct: cl.length ? Math.round((won / cl.length) * 100) : null,
      avgR: cl.length ? total / cl.length : null, totalR: total,
      open: x.length - cl.length, openR: op.length ? op.reduce((a, s) => a + s.r, 0) / op.length : null,
    }
  })
  return { state: r.state, error: r.error || '', since: d.since || '', updated: d.updated || '', signals, sum }
}

/* stocks with too little history for this pair (a new IPO) — the scan leaves the pair empty */
export const tooNew = (rows, pair) => rows.filter((x) => !x[pair])

/* rows of one pair, filtered for the screen. f = { status: 'entry'|'ready'|'wait'|'exit'|'all', q, price, starsOnly } */
export function filterEntry(rows, pair, f, stars = []) {
  const q = (f.q || '').trim().toLowerCase()
  const order = { entry: 0, ready: 1, wait: 2, exit: 3, none: 4 }
  return rows
    .filter((x) => x[pair])
    .filter((x) => f.status === 'all' || STATUS[x[pair].status]?.group === f.status)
    .filter((x) => !f.price || x.price_tag === f.price)
    .filter((x) => !f.starsOnly || stars.includes(x.symbol))
    .filter((x) => !q || x.symbol.toLowerCase().includes(q) || (x.company || '').toLowerCase().includes(q))
    .sort((a, b) => (order[STATUS[a[pair].status]?.group] ?? 9) - (order[STATUS[b[pair].status]?.group] ?? 9)
      || (a[pair].entry?.ago ?? 999) - (b[pair].entry?.ago ?? 999) || a.symbol.localeCompare(b.symbol))
}

export function entryCounts(rows, pair) {
  const c = { entry: 0, ready: 0, wait: 0, exit: 0, all: 0 }
  rows.forEach((x) => { const g = x[pair] && STATUS[x[pair].status]?.group; if (g) { c.all += 1; if (g in c) c[g] += 1 } })
  return c
}

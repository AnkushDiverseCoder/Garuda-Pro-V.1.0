import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { downloadFile, req } from '@/lib/api'
import { useShared } from './useShared'

/*
  My Analysis → Part 1 "Strong company" list (owner, 13 Dec 2026) — the ONE
  place this logic lives. The server grades every NIFTY 500 stock with the 6
  company checks (backend/quality_list.py); this hook loads that list, keeps
  asking while the server is still building it, filters it for the page, and
  keeps each person's own stars. Works without Zerodha.
  (The grade key stays 'investable' on the server; people see "Strong company".)
*/
export const GRADES = {
  investable: { label: 'Strong company', short: 'Strong', tone: 'success', text: 'All 6 checks pass — a financially strong business. Only these go to Part 2. Strong does not mean “buy now”.' },
  watch: { label: 'Watchlist', short: 'Watch', tone: 'butter', text: '4 or 5 checks pass — keep an eye on it and check again after the next results.' },
  avoid: { label: 'Avoid', short: 'Avoid', tone: 'danger', text: '3 or fewer checks pass — stay away for now.' },
}

/* Price tag — NOT part of the grade: price against a rough fair value
   (EPS × the industry's middle PE). */
export const PRICE_TAGS = {
  discount: { label: 'Discount', tone: 'success', text: 'Price is 20% or more below its rough fair value.' },
  fair: { label: 'Fair price', tone: 'muted', text: 'Price is near its rough fair value.' },
  expensive: { label: 'Expensive', tone: 'danger', text: 'Price is 50% or more above its rough fair value — wait for a better price.' },
}

/* source '' = the NIFTY 500; 'ipo' = mainboard IPOs graded with the same 6 checks (owner, 19 Dec 2026). */
const q = (source) => (source === 'ipo' ? '?source=ipo' : '')

export function useQualityList(source = '') {
  const r = useShared(`analysis:quality${source ? `:${source}` : ''}`, () => req(`/api/analysis/quality${q(source)}`))
  const d = r.data || {}
  const building = !!d.building

  // while the server builds the list, look again every 5 seconds
  useEffect(() => {
    if (!building) return undefined
    const id = setTimeout(() => r.reload({ quiet: true }), 5000)
    return () => clearTimeout(id)
  }, [building, d, r.reload]) // eslint-disable-line react-hooks/exhaustive-deps

  const [busy, setBusy] = useState(false)
  const refresh = async () => {
    setBusy(true)
    await req(`/api/analysis/quality/refresh${q(source)}`, { method: 'POST', body: '{}' })
    await r.reload({ quiet: true })
    setBusy(false)
  }

  const rows = d.rows || []
  const bySymbol = useMemo(() => Object.fromEntries(rows.map((x) => [x.symbol, x])), [rows])
  const sectors = useMemo(() => [...new Set(rows.map((x) => x.industry).filter(Boolean))].sort(), [rows])
  return {
    state: r.state, error: r.error || d.error || '', reload: r.reload, refresh, refreshing: busy || building,
    rows, bySymbol, sectors, counts: d.counts || { investable: 0, watch: 0, avoid: 0 }, total: d.total || 0,
    changes: d.changes || [], builtAt: d.built_at || '', building, promoterFound: d.promoter_found !== false,
  }
}

/* Part 1 information tags (owner, 18 Dec 2026) — NOT part of the 6 checks:
   F&O + lot size, F&O ban today, next results date, average daily trade and the
   "Best liquidity · Covered-call ready" badge (backend/stock_tags.py). */
const NO_TAGS = {}
export function useStockTags() {
  const r = useShared('analysis:tags', () => req('/api/analysis/tags'))
  const d = r.data || {}
  return { tags: d.tags || NO_TAGS, liquidCr: d.liquid_cr || 200, resultsNote: d.results_note || '', banList: d.ban_list || [], asOf: d.as_of || '' }
}

/* Short date: 2027-01-22 → 22 Jan */
export const shortDate = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '')

/* Each person's own starred stocks (kept on the server, so every device sees them). */
export function useAnalysisStars() {
  const r = useShared('analysis:stars', () => req('/api/analysis/stars'))
  const list = r.data?.stars || []
  const toggle = async (symbol) => {
    const on = !list.includes(symbol)
    await req('/api/analysis/stars', { method: 'POST', body: JSON.stringify({ symbol, on }) })
    await r.reload({ quiet: true })
  }
  const clear = async (symbols) => {
    await req('/api/analysis/stars/clear', { method: 'POST', body: JSON.stringify({ symbols }) })
    await r.reload({ quiet: true })
  }
  return { stars: list, isStar: (s) => list.includes(s), toggle, clear }
}

/* Excel of exactly the stocks on screen. */
export function downloadQualityExcel(symbols, label, source = '') {
  const p = new URLSearchParams({ symbols: symbols.join(','), label, ...(source ? { source } : {}) })
  const day = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }).replace(/ /g, '')
  return downloadFile(`/api/analysis/quality/export.xlsx?${p}`, `My Analysis_${label}_${day}.xlsx`)
}

/* IPO periods: listed within the last N days, or a custom from–to range (ISO dates). */
export const IPO_PERIODS = [['180', 'Last 6 months'], ['365', 'Last 1 year'], ['730', 'Last 2 years'], ['1095', 'Last 3 years'], ['custom', 'Custom range']]
const isoDaysAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10) }
export function ipoInPeriod(rows, period, from, to) {
  if (period === 'custom') return rows.filter((x) => (!from || x.listed >= from) && (!to || x.listed <= to))
  const since = isoDaysAgo(Number(period) || 365)
  return rows.filter((x) => x.listed >= since)
}
/* The IPO period chosen in Part 1 — shared so Part 2's "Strong IPOs" scan shows the same IPOs. Kept on this device. */
const PKEY = 'garuda:ipo-period'
let ipoP = (() => { try { return { period: '365', from: '', to: '', ...JSON.parse(localStorage.getItem(PKEY) || '{}') } } catch { return { period: '365', from: '', to: '' } } })()
const ipoSubs = new Set()
const setIpoP = (next) => {
  ipoP = { ...ipoP, ...next }
  try { localStorage.setItem(PKEY, JSON.stringify(ipoP)) } catch { /* private mode */ }
  ipoSubs.forEach((cb) => cb())
}
export function useIpoPeriod() {
  const p = useSyncExternalStore((cb) => { ipoSubs.add(cb); return () => ipoSubs.delete(cb) }, () => ipoP)
  return {
    period: p.period, range: { from: p.from, to: p.to },
    setPeriod: (period) => setIpoP({ period }),
    setRange: (fn) => { const r = typeof fn === 'function' ? fn({ from: ipoP.from, to: ipoP.to }) : fn; setIpoP({ from: r.from, to: r.to }) },
    label: p.period === 'custom' ? `${p.from || 'start'} to ${p.to || 'today'}` : IPO_PERIODS.find((x) => x[0] === p.period)?.[1] || '',
    filter: (rows) => ipoInPeriod(rows, p.period, p.from, p.to),
  }
}
export const ipoAge = (days) => (days == null ? '' : days < 60 ? `${days} days` : days < 730 ? `${Math.round(days / 30.4)} months` : `${(days / 365).toFixed(1)} years`)

/* TradingView writes '-' in an NSE symbol as '_' (BAJAJ-AUTO → NSE:BAJAJ_AUTO). */
export const tvName = (s) => s.replace(/-/g, '_')

const SORTS = {
  passed: (a, b) => b.passed - a.passed || (b.mcap_cr || 0) - (a.mcap_cr || 0),
  mcap: (a, b) => (b.mcap_cr || 0) - (a.mcap_cr || 0),
  roe: (a, b) => (roe(b) ?? -1e9) - (roe(a) ?? -1e9),
  pe: (a, b) => (a.pe > 0 ? a.pe : 1e9) - (b.pe > 0 ? b.pe : 1e9),
  discount: (a, b) => (a.value_gap ?? 1e9) - (b.value_gap ?? 1e9),
  name: (a, b) => a.symbol.localeCompare(b.symbol),
}
const roe = (x) => x.checks?.[2]?.value

/* f = { grade: 'investable'|'watch'|'avoid'|'stars'|'all', stars: [...], q, sector, price: ''|'discount'|'fair'|'expensive', fno: ''|'fno'|'liquid', sort }
   tags = useStockTags().tags (only needed for the fno filter) */
export function filterQuality(rows, f, tags = {}) {
  const q = (f.q || '').trim().toUpperCase()
  return rows
    .filter((x) => f.grade === 'all' || (f.grade === 'stars' ? (f.stars || []).includes(x.symbol) : x.grade === f.grade))
    .filter((x) => !f.sector || x.industry === f.sector)
    .filter((x) => !f.price || x.price_tag === f.price)
    .filter((x) => !f.fno || (f.fno === 'liquid' ? tags[x.symbol]?.liquid : tags[x.symbol]?.fno))
    .filter((x) => !q || x.symbol.includes(q) || (x.company || '').toUpperCase().includes(q))
    .sort(SORTS[f.sort] || SORTS.passed)
}

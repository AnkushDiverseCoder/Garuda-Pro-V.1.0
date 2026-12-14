import { api } from '@/lib/api'
import { useAuth } from '@/auth/AuthContext.jsx'
import { useKiteStatus } from './useKite'
import { useShared } from './useShared'

/*
  My Zerodha — the ONE place this logic lives (owner, 12 Dec 2026).
  The server reads the logged-in user's OWN Zerodha account with their own
  Kite login, so every user only ever sees their own figures.
  Every widget on the page asks for the same key → ONE request.
  The key carries the signed-in user's id, so if someone signs out and another
  user signs in on the same tab, the first person's figures are never shown.
*/

/* Holdings, mutual funds, SIPs, cash, today's trading, allocation, health.
   Live prices: re-read every minute while connected. */
export function usePortfolio() {
  const { connected } = useKiteStatus()
  const { user } = useAuth()
  const r = useShared(`portfolio:summary:${user?.id || '-'}`, api.portfolioSummary, { pollMs: connected ? 60_000 : 0 })
  const d = r.data && !r.data.error ? r.data : null
  return {
    state: r.state, error: r.error, reload: r.reload, ready: !!d,
    user: d?.user || '', brokerId: d?.broker_id || '', asOf: d?.as_of || '',
    totals: d?.totals || null, stocks: d?.stocks || [], funds: d?.funds || [], sips: d?.sips || [],
    cash: d?.cash || null, positions: d?.positions || [], orders: d?.orders || [],
    ordersCount: d?.orders_count || 0, allocation: d?.allocation || { kind: [], sector: [], size: [] },
    history: d?.history || [], health: d?.health || [], notes: d?.notes || [],
    raw: d?.raw || null,     // exactly what Zerodha sent
    broker: d?.broker || 'Zerodha',   // 14 Dec 2026: or Dhan — names the page and its notes
  }
}

/* One year of prices per holding (52-week high/low, 200-day average) and the
   "current holdings over the last year vs Nifty 50" line. Slow the first time
   (about a third of a second per stock), then cached on the server for the day. */
export function usePortfolioTrend() {
  const { user } = useAuth()
  const r = useShared(`portfolio:trend:${user?.id || '-'}`, api.portfolioTrend, { pollMs: 30 * 60_000 })
  const d = r.data && !r.data.error ? r.data : null
  return {
    state: r.state, error: r.error, reload: r.reload, ready: !!d,
    per: d?.per || {}, backtest: d?.backtest || [], health: d?.health || [],
    mine1y: d?.mine_1y ?? null, nifty1y: d?.nifty_1y ?? null, from: d?.from || '',
    missing: d?.missing || [], shortHistory: d?.short_history || [],
  }
}

/* Future value, year by year: today's value grows at `rate` % a year and the
   monthly SIP is added every month (compounded monthly). A projection only. */
export function projectFuture({ start = 0, monthly = 0, years = 10, rates = [8, 12, 15] }) {
  const rows = []
  for (let y = 0; y <= years; y++) {
    const row = { label: y === 0 ? 'Today' : `${y}y`, year: y, invested: start + monthly * 12 * y }
    rates.forEach((rate) => {
      const m = rate / 100 / 12, n = y * 12
      const g = Math.pow(1 + m, n)
      row[`r${rate}`] = start * g + (m ? monthly * ((g - 1) / m) : monthly * n)
    })
    rows.push(row)
  }
  return rows
}

/* ₹ in Indian style: 1,23,456 / ₹12.3 L / ₹1.25 Cr */
export function rupees(v, { short = false, d = 0 } = {}) {
  if (v == null || Number.isNaN(v)) return '—'
  const a = Math.abs(v), sign = v < 0 ? '−' : ''
  if (short && a >= 1e7) return `${sign}₹${(a / 1e7).toFixed(2)} Cr`
  if (short && a >= 1e5) return `${sign}₹${(a / 1e5).toFixed(2)} L`
  return `${sign}₹${a.toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d })}`
}

import { req } from '@/lib/api'
import { useRequest } from './useRequest'

/* Intraday 5 (owner, 18 Dec 2026): today's checks of the five intraday cash
   stocks — opening range, VWAP side, vs Nifty, in play, and any BUY / SELL
   setup (ORB + VWAP, VWAP pullback). Refreshes every minute (the server
   checks once per finished 5-min candle). `spares` adds the spare stocks. */
export function useIntradayFive(spares = false) {
  return useRequest(() => req(`/api/dashboard/intraday-five${spares ? '?spares=1' : ''}`), [spares], { pollMs: 60_000 })
}

/* The list (everyone reads it; only the Admin can change it). */
export function useIntradayFiveList() {
  return useRequest(() => req('/api/intraday-five/list'), [])
}

const post = (path, body) => req(path, { method: 'POST', body: JSON.stringify(body) })
export const saveIntradayFiveList = (main, spares) => post('/api/admin/intraday-five/list', { main, spares })
export const runIntradayFiveCheck = (symbols) => post('/api/admin/intraday-five/check', { symbols })

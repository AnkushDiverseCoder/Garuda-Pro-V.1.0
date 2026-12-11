import { useMemo } from 'react'
import { api } from '@/lib/api'
import { useKiteStatus } from './useKite'
import { useRequest } from './useRequest'
import { useShared } from './useShared'

/*
  Markets → FII / DII and Stock Result Calendar — the ONE place this logic lives.
  Both read NSE's free public files on the server, so they work WITHOUT Zerodha
  (live prices and result-day moves appear once Zerodha is connected).
*/

/* FII / DII / Pro / Retail & HNI: views, cash, full split, trend.
   `date` (YYYY-MM-DD) = that day; '' = latest. Every widget on the page passes
   the same date, so they share ONE request. Only the latest day is re-checked
   (every 10 minutes); a past day never changes. */
export function useFiiDii(date = '') {
  const r = useShared(`fii-dii:${date || 'latest'}`, () => api.fiiDii(date), { pollMs: date ? 0 : 600_000 })
  const d = r.data || {}
  return {
    state: r.state, error: r.error, reload: r.reload,
    parties: d.parties || [], headline: d.headline || '', cash: d.cash || null,
    asOf: d.as_of || '', prevDate: d.prev_date || '', trend: d.trend || [],
    cashTrend: d.cash_trend || [], cashSince: d.cash_since || '', notes: d.notes || [],
    isLatest: d.latest !== false, earliest: d.earliest || '2020-01-01', today: d.today || '',
  }
}

/* Upcoming result dates + other board meetings. Prices refresh every minute
   while Zerodha is connected; NSE's list itself changes a few times a day. */
export function useResultCalendar() {
  const { connected } = useKiteStatus()
  const r = useShared('result-calendar', api.resultCalendar, { pollMs: connected ? 60_000 : 900_000 })
  const events = r.data?.events || []
  const industries = useMemo(
    () => [...new Set(events.map((e) => e.industry).filter(Boolean))].sort(),
    [events],
  )
  return {
    state: r.state, error: r.error, reload: r.reload, events, industries,
    counts: r.data?.counts || null, asOf: r.data?.as_of || '', live: !!r.data?.live, connected,
  }
}

/* One company: past result dates, last quarters, result-day moves. */
export function useResultCompany(symbol) {
  const r = useRequest(() => api.resultCompany(symbol), [symbol], { enabled: !!symbol })
  return { ...r, info: r.data && !r.data.error ? r.data : null }
}

/* Filters for the calendar list — kept here so the page and the list agree. */
export function filterEvents(events, { q = '', fnoOnly = false, showOther = false, industry = '' }) {
  const t = q.trim().toLowerCase()
  return events.filter((e) =>
    (showOther || e.is_result) &&
    (!fnoOnly || e.fno) &&
    (!industry || e.industry === industry) &&
    (!t || e.symbol.toLowerCase().includes(t) || e.company.toLowerCase().includes(t)))
}

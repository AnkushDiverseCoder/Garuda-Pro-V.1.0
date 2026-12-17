import { useCallback, useState } from 'react'
import { req } from '@/lib/api'
import { useRequest } from './useRequest'

/* The momentum check beside an option report (owner, 17 Dec 2026): 1-hour trend
   + 5-minute entry momentum as it was at the scan's time. Information only.
   Each person turns it on or off for themself (kept in this browser); while it
   is off nothing is fetched. */
const KEY = 'garuda:momentum-check'
const readOn = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }

export const MOMENTUM_STATE = {
  buy_confirmed: { label: 'Buying confirmed', side: 1 },
  buy_started: { label: 'Buying started', side: 1 },
  sell_confirmed: { label: 'Selling confirmed', side: -1 },
  sell_started: { label: 'Selling started', side: -1 },
  rest_above: { label: 'Resting above 50', side: 0 },
  rest_below: { label: 'Resting below 50', side: 0 },
  mixed: { label: 'Mixed — no clear side', side: 0 },
  none: { label: 'Not enough candles', side: 0 },
}

export const MOMENTUM_MATCH = {
  same: { label: 'Same direction as the report', tone: 'success', hint: 'Both timeframes agree with the report.' },
  partly: { label: 'Only partly matching', tone: 'sand', hint: 'One timeframe has no clear side yet — your call, maybe wait.' },
  against: { label: 'Not matching — wait', tone: 'danger', hint: 'Momentum points the other way to the report.' },
  none: { label: 'No direction to compare', tone: 'muted', hint: 'This decision has no up or down side (no trade or straddle).' },
}

export function useMomentumCheck(id) {
  const [on, setOnState] = useState(readOn)
  const setOn = useCallback((v) => {
    setOnState(v)
    try { localStorage.setItem(KEY, v ? '1' : '0') } catch { /* private mode */ }
  }, [])
  const r = useRequest(() => req(`/api/pro/momentum?id=${encodeURIComponent(id)}`), [id], { enabled: !!id && on })
  return { on, setOn, data: r.data, state: r.state, error: r.error }
}

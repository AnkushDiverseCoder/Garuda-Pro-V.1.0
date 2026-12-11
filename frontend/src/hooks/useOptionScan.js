import { useCallback, useEffect, useRef, useState } from 'react'
import { api, runScan } from '@/lib/api'
import { useRequest } from './useRequest'
import { useShared } from './useShared'

/* The ONE logic for every Options Buying / Selling tab.
   side: 'buying' | 'selling'   target: 'NIFTY' | 'BANKNIFTY' | 'SENSEX' | 'STOCK'
   Shows the TEAM's latest report on this tab — it stays until the next scan
   of the tab, whoever runs it (owner, 11 Dec 2026). Re-checked every 30 s so
   a teammate's new scan appears by itself. A scan takes 1–3 minutes; if the
   connection drops, the server still finishes and the saved copy is used. */
export function useOptionScan(side, target) {
  const key = `options:${side}:${target}`
  const latest = useRequest(() => api.optionLatest(side, target), [side, target], { pollMs: 30_000 })
  const [fresh, setFresh] = useState(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [seconds, setSeconds] = useState(0)
  const timer = useRef(null)

  useEffect(() => { setFresh(null); setError('') }, [key])
  useEffect(() => () => clearInterval(timer.current), [])

  const run = useCallback(async (symbol = '') => {
    setRunning(true); setError(''); setSeconds(0)
    const t0 = Date.now()
    clearInterval(timer.current)
    timer.current = setInterval(() => setSeconds(Math.round((Date.now() - t0) / 1000)), 1000)
    const r = await runScan(key, () => api.optionScan(side, target, symbol))
    clearInterval(timer.current)
    setRunning(false)
    if (!r || r._offline) setError('The Garuda server is not reachable.')
    else if (r._error || r.error) setError(r._error || r.error)
    else { setFresh(r); latest.reload({ quiet: true }) }
    return r
  }, [key, side, target, latest])

  const team = latest.data?.found ? latest.data.payload : null
  // the newer of "what I just ran" and "the team's latest"
  const result = fresh && (!team || (fresh.run_at || '') >= (team.run_at || '')) ? fresh : team
  return {
    result, running, seconds, error, run,
    teamRunning: latest.data?.running_by || '',
    loading: latest.state === 'loading' && !latest.data,
  }
}

/* Every F&O stock (for the Stocks tab) — one request shared by all tabs. */
export function useFnoStocks(enabled = true) {
  const r = useShared('fno-stocks', api.fnoStocks, { enabled })
  return { stocks: r.data?.stocks || [], error: r.data?.error || r.error, state: r.state }
}

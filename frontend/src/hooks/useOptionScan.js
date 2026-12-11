import { useCallback, useEffect, useRef, useState } from 'react'
import { api, runScan } from '@/lib/api'
import { useLastScan } from './useLastScan'
import { useShared } from './useShared'

/* The ONE logic for every Options Buying / Selling tab.
   side: 'buying' | 'selling'   target: 'NIFTY' | 'BANKNIFTY' | 'SENSEX' | 'STOCK'
   Shows today's last report for this tab until a new one is run. A scan takes
   1–3 minutes; if the connection drops, the server still finishes and the
   saved copy is picked up (runScan). */
export function useOptionScan(side, target) {
  const key = `options:${side}:${target}`
  const last = useLastScan(key)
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
    else setFresh(r)
    return r
  }, [key, side, target])

  const result = fresh || (last.found && !last.payload?.error ? last.payload : null)
  return { result, running, seconds, error, run, savedAt: fresh ? '' : last.at, loadingLast: last.state === 'loading' }
}

/* Every F&O stock (for the Stocks tab) — one request shared by all tabs. */
export function useFnoStocks(enabled = true) {
  const r = useShared('fno-stocks', api.fnoStocks, { enabled })
  return { stocks: r.data?.stocks || [], error: r.data?.error || r.error, state: r.state }
}

import { useCallback, useEffect, useRef, useState } from 'react'

/*
  The one shared way to load data from the API.
  Returns { data, state, error, reload } where state is
  'loading' | 'ok' | 'error' (server said no) | 'offline' (backend not reachable).
  `fn` must return the api.* promise; pass `deps` like useEffect.
*/
export function useRequest(fn, deps = [], { enabled = true, pollMs = 0 } = {}) {
  const [data, setData] = useState(null)
  const [state, setState] = useState(enabled ? 'loading' : 'idle')
  const [error, setError] = useState('')
  const alive = useRef(true)

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setState('loading')
    const r = await fn()
    if (!alive.current) return r
    if (!r || r._offline) { setState('offline'); setError('The Garuda server is not reachable.'); return r }
    if (r._error) { setState('error'); setError(r._error); return r }
    if (r.error) { setState('error'); setError(r.error); setData(r); return r }
    setData(r); setError(''); setState('ok')
    return r
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    alive.current = true
    if (enabled) load()
    let id
    if (enabled && pollMs) id = setInterval(() => load({ quiet: true }), pollMs)
    return () => { alive.current = false; if (id) clearInterval(id) }
  }, [load, enabled, pollMs])

  return { data, state, error, reload: load }
}

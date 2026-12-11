import { useCallback, useEffect, useSyncExternalStore } from 'react'

/*
  Like useRequest, but SHARED: every component asking for the same `key` gets
  the same answer from ONE request (and one poll timer), however many widgets
  use it. Returns { data, state, error, reload }.
  state: 'idle' (disabled) | 'loading' | 'ok' | 'error' | 'offline'.
*/
const stores = new Map()
const IDLE = { data: null, state: 'idle', error: '' }

function storeFor(key, fn, pollMs) {
  let s = stores.get(key)
  if (s) { s.fn = fn; return s }
  s = { snap: { data: null, state: 'loading', error: '' }, subs: new Set(), timer: null, fn, pollMs, inflight: null }
  s.emit = () => s.subs.forEach((cb) => cb())
  s.load = async ({ quiet = false } = {}) => {
    if (s.inflight) return s.inflight
    if (!quiet && s.snap.state !== 'ok') { s.snap = { ...s.snap, state: 'loading' }; s.emit() }
    s.inflight = (async () => {
      const r = await s.fn()
      if (!r || r._offline) s.snap = { ...s.snap, state: 'offline', error: 'The Garuda server is not reachable.' }
      else if (r._error) s.snap = { ...s.snap, state: 'error', error: r._error }
      else if (r.error) s.snap = { data: r, state: 'error', error: r.error }
      else s.snap = { data: r, state: 'ok', error: '' }
      s.emit()
      return r
    })()
    try { return await s.inflight } finally { s.inflight = null }
  }
  s.subscribe = (cb) => {
    s.subs.add(cb)
    if (s.subs.size === 1) {
      s.load({ quiet: true })
      if (s.pollMs) s.timer = setInterval(() => s.load({ quiet: true }), s.pollMs)
    }
    return () => {
      s.subs.delete(cb)
      if (!s.subs.size && s.timer) { clearInterval(s.timer); s.timer = null }
    }
  }
  stores.set(key, s)
  return s
}

const noop = () => () => {}

export function useShared(key, fn, { enabled = true, pollMs = 0 } = {}) {
  const s = enabled ? storeFor(key, fn, pollMs) : null
  const snap = useSyncExternalStore(s ? s.subscribe : noop, () => (s ? s.snap : IDLE))
  const reload = useCallback((o) => (s ? s.load(o) : Promise.resolve(null)), [s])
  return { ...snap, reload }
}

/* Ask every widget using `key` to fetch again now (e.g. right after connecting). */
export function refreshShared(key) { const s = stores.get(key); if (s) s.load({ quiet: true }) }

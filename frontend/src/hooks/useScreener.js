import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, downloadFile } from '@/lib/api'
import { useRequest } from './useRequest'
import { useShared } from './useShared'

/*
  Stock Screener logic (owner approved 12 Dec 2026) — the ONE place it lives.

  A "screen" is: the filters (each a min / max range or a set of tick boxes),
  the extra columns, the sort, a name and a note. The table follows the
  filters: every filter you add becomes a column, as on Tickertape.
  The server answers every change from its nightly table, so results update
  as you type (a short pause first, so a slider drag is one request).
*/
const BASE = ['close', 'r1d']                         // always the first two columns
const NOT_COLUMNS = ['universe', 'sector', 'fno']    // shown in the name cell instead
const START_COLUMNS = ['r1w', 'r1m', 'r1y', 'rsi', 'rel_vol']   // a new screen's other columns (untick any)
const BLANK = { id: null, name: 'Stock Screener', note: '', shared: false, filters: [], extra: START_COLUMNS, sort: 'r1d', dir: 'desc' }
const fail = (r) => (!r || r._offline ? 'The Garuda server is not reachable.' : r._error || r.error || '')

export function columnsOf(screen) {
  const keys = screen.filters.map((f) => f.key).filter((k) => !NOT_COLUMNS.includes(k))
  return [...new Set([...BASE, ...keys, ...screen.extra])]
}

/* Is this filter actually narrowing the list? (an opened but empty filter is not) */
export const isActive = (f) => (f.values ? f.values.length > 0 : (f.min !== '' && f.min != null) || (f.max !== '' && f.max != null))

export function useScreener() {
  const meta = useShared('screener:meta', () => api.screenerMeta())
  const m = meta.data || {}
  const fields = useMemo(() => Object.fromEntries((m.fields || []).map((f) => [f.key, f])), [m.fields])

  const [screen, setScreen] = useState(BLANK)
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(20)
  const [search, setSearch] = useState('')
  const [dirty, setDirty] = useState(false)
  const columns = useMemo(() => columnsOf(screen), [screen])

  /* ---- the result table (debounced) ---- */
  const [res, setRes] = useState({ state: 'loading', data: null, error: '' })
  const seq = useRef(0)
  const body = useMemo(() => ({
    filters: screen.filters.filter(isActive), columns, sort: screen.sort, dir: screen.dir, page, size, search,
  }), [screen.filters, columns, screen.sort, screen.dir, page, size, search])
  useEffect(() => {
    const n = ++seq.current
    setRes((r) => ({ ...r, state: r.data ? 'refreshing' : 'loading' }))
    const t = setTimeout(async () => {
      const r = await api.screenerRun(body)
      if (n !== seq.current) return
      const e = fail(r)
      setRes(e ? { state: 'error', data: null, error: e } : { state: 'ok', data: r, error: '' })
    }, 250)
    return () => clearTimeout(t)
  }, [body, meta.data?.status?.as_of])

  /* ---- editing the screen ---- */
  const change = useCallback((fn) => { setScreen((s) => fn(s)); setPage(1); setDirty(true) }, [])
  const addFilter = useCallback((key) => change((s) => (s.filters.some((f) => f.key === key) ? s
    : { ...s, filters: [...s.filters, fields[key]?.kind === 'select' ? { key, values: [] } : { key, min: '', max: '' }] })), [change, fields])
  const removeFilter = useCallback((key) => change((s) => ({ ...s, filters: s.filters.filter((f) => f.key !== key) })), [change])
  const setFilter = useCallback((key, patch) => change((s) => ({ ...s, filters: s.filters.map((f) => (f.key === key ? { ...f, ...patch } : f)) })), [change])
  const setFilterKeys = useCallback((keys) => change((s) => {
    const keep = s.filters.filter((f) => keys.includes(f.key))
    const add = keys.filter((k) => !s.filters.some((f) => f.key === k))
      .map((key) => (fields[key]?.kind === 'select' ? { key, values: [] } : { key, min: '', max: '' }))
    return { ...s, filters: [...keep, ...add] }
  }), [change, fields])
  const resetFilters = useCallback(() => change((s) => ({ ...s, filters: [] })), [change])
  const toggleColumn = useCallback((key) => change((s) => ({ ...s, extra: s.extra.includes(key) ? s.extra.filter((k) => k !== key) : [...s.extra, key] })), [change])
  const sortBy = useCallback((key) => { setScreen((s) => ({ ...s, sort: key, dir: s.sort === key && s.dir === 'desc' ? 'asc' : 'desc' })); setPage(1) }, [])
  const setInfo = useCallback((patch) => { setScreen((s) => ({ ...s, ...patch })); setDirty(true) }, [])

  /* ---- saved screens ---- */
  const saved = useRequest(() => api.screenerScreens(), [])
  const screens = saved.data?.screens || []
  const open = useCallback((sc) => {
    const keys = (sc.filters || []).map((f) => f.key)
    setScreen({ id: sc.mine ? sc.id : null, name: sc.mine ? sc.name : `${sc.name} (copy)`, note: sc.note || '', shared: sc.mine ? !!sc.shared : false,
      filters: sc.filters || [], extra: (sc.columns || []).filter((k) => !BASE.includes(k) && !keys.includes(k)),
      sort: sc.sort || 'r1d', dir: sc.dir || 'desc' })
    setPage(1); setSearch(''); setDirty(!sc.mine)
  }, [])
  const startNew = useCallback(() => { setScreen(BLANK); setPage(1); setSearch(''); setDirty(false) }, [])
  const save = useCallback(async (patch = {}) => {
    const s = { ...screen, ...patch }
    const r = await api.screenerScreenSave({ id: s.id, name: s.name, note: s.note, shared: s.shared,
      filters: s.filters, columns: columnsOf(s), sort: s.sort, dir: s.dir })
    const e = fail(r)
    if (e) return { error: e }
    setScreen((x) => ({ ...x, ...patch, id: r.screen.id, name: r.screen.name }))
    setDirty(false)
    saved.reload({ quiet: true })
    return r
  }, [screen, saved])
  const remove = useCallback(async (id) => {
    const e = fail(await api.screenerScreenDelete(id))
    if (!e) { saved.reload({ quiet: true }); if (id === screen.id) startNew() }
    return e
  }, [saved, screen.id, startNew])

  /* ---- Excel (every matching row, not just this page) ---- */
  const exportXlsx = useCallback(() => {
    const q = encodeURIComponent(JSON.stringify({ ...body, name: screen.name }))
    const day = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-')
    return downloadFile(`/api/screener/export?q=${q}`, `Garuda_Stock_Screener_${screen.name.replace(/[^A-Za-z0-9]+/g, '_')}_${day}.xlsx`)
  }, [body, screen.name])

  /* ---- data status + Admin "update now" ---- */
  const building = !!m.status?.running
  useEffect(() => {
    if (!building) return undefined
    const id = setInterval(() => meta.reload({ quiet: true }), 4000)
    return () => clearInterval(id)
  }, [building, meta])
  const build = useCallback(async () => { const r = await api.screenerBuild(); meta.reload({ quiet: true }); return fail(r) || r.error || '' }, [meta])

  return {
    meta: m, metaState: meta.state, fields, screen, columns, dirty,
    result: res, page, setPage, size, setSize: (n) => { setSize(n); setPage(1) }, search, setSearch: (q) => { setSearch(q); setPage(1) },
    addFilter, removeFilter, setFilter, setFilterKeys, resetFilters, toggleColumn, sortBy, setInfo,
    screens, open, startNew, save, remove, exportXlsx, build, building,
  }
}

import { useEffect, useMemo, useState } from 'react'
import { req } from '@/lib/api'
import { useShared } from './useShared'

/*
  My Analysis → Part 1 "Investable list" (owner, 13 Dec 2026) — the ONE place
  this logic lives. The server grades every NIFTY 500 stock with the 6 company
  checks (backend/quality_list.py); this hook loads that list, keeps asking
  while the server is still building it, and filters it for the page.
  Works without Zerodha.
*/
export const GRADES = {
  investable: { label: 'Investable', short: 'Investable', tone: 'success', text: 'All 6 checks pass — a good company. Only these go to Part 2.' },
  watch: { label: 'Watchlist', short: 'Watch', tone: 'butter', text: '4 or 5 checks pass — keep an eye on it and check again after the next results.' },
  avoid: { label: 'Avoid', short: 'Avoid', tone: 'danger', text: '3 or fewer checks pass — stay away for now.' },
}

const load = () => req('/api/analysis/quality')

export function useQualityList() {
  const r = useShared('analysis:quality', load)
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
    await req('/api/analysis/quality/refresh', { method: 'POST', body: '{}' })
    await r.reload({ quiet: true })
    setBusy(false)
  }

  const rows = d.rows || []
  const sectors = useMemo(() => [...new Set(rows.map((x) => x.industry).filter(Boolean))].sort(), [rows])
  return {
    state: r.state, error: r.error || d.error || '', reload: r.reload, refresh, refreshing: busy || building,
    rows, sectors, counts: d.counts || { investable: 0, watch: 0, avoid: 0 }, total: d.total || 0,
    builtAt: d.built_at || '', building, promoterFound: d.promoter_found !== false,
  }
}

const SORTS = {
  passed: (a, b) => b.passed - a.passed || (b.mcap_cr || 0) - (a.mcap_cr || 0),
  mcap: (a, b) => (b.mcap_cr || 0) - (a.mcap_cr || 0),
  roe: (a, b) => (roe(b) ?? -1e9) - (roe(a) ?? -1e9),
  pe: (a, b) => (a.pe > 0 ? a.pe : 1e9) - (b.pe > 0 ? b.pe : 1e9),
  name: (a, b) => a.symbol.localeCompare(b.symbol),
}
const roe = (x) => x.checks?.[2]?.value

/* f = { grade: 'investable'|'watch'|'avoid'|'all', q, sector, hideCostly, sort } */
export function filterQuality(rows, f) {
  const q = (f.q || '').trim().toUpperCase()
  return rows
    .filter((x) => f.grade === 'all' || x.grade === f.grade)
    .filter((x) => !f.sector || x.industry === f.sector)
    .filter((x) => !f.hideCostly || !x.costly)
    .filter((x) => !q || x.symbol.includes(q) || (x.company || '').toUpperCase().includes(q))
    .sort(SORTS[f.sort] || SORTS.passed)
}

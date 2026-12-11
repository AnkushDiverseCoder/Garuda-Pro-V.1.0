import { useCallback, useEffect, useRef, useState } from 'react'
import { api, downloadFile } from '@/lib/api'
import { useRequest } from './useRequest'

/* Scan History for the whole team. `month` = 'YYYY-MM' ('' = every month). */
export function useHistoryList(month) {
  const r = useRequest(() => api.historyList(month), [month])
  const remove = useCallback(async (ids) => {
    const res = await api.historyDelete(ids)
    await r.reload({ quiet: true })
    return res
  }, [r])
  /* the full saved report (for a PDF straight from the list) */
  const fetchItem = useCallback((id) => api.historyItem(id), [])
  return {
    fetchItem,
    items: r.data?.items || [], months: r.data?.months || [], members: r.data?.members || [], people: r.data?.people || [],
    state: r.state, error: r.error, reload: r.reload, remove,
  }
}

/* One saved report (full text + layout data). */
export function useHistoryItem(id) {
  return useRequest(() => api.historyItem(id), [id], { enabled: !!id })
}

/* Admin Scan Analysis: every saved option scan in a date range, the Excel
   ledger of the same selection. q = { start, end, side, target, member }. */
export function useScanAnalysis() {
  const [q, setQ] = useState(null)
  const [data, setData] = useState(null)
  const [state, setState] = useState('idle')
  const [error, setError] = useState('')
  const search = useCallback(async (query) => {
    setQ(query); setState('loading'); setError('')
    const r = await api.historyRange(query)
    if (!r || r._offline) { setState('error'); setError('The Garuda server is not reachable.'); return }
    if (r._error || r.error) { setState('error'); setError(r._error || r.error); return }
    setData(r); setState('ok')
  }, [])
  const excel = useCallback(async () => {
    if (!q) return false
    return downloadFile(api.historyLedgerPath(q), `Garuda_Scan_Ledger_${data?.start || q.start}_to_${data?.end || q.end}.xlsx`)
  }, [q, data])
  /* "Check results now": real 5-minute prices from Zerodha, in the
     background; the list refreshes by itself when it finishes. */
  const [job, setJob] = useState(null)
  const poll = useRef(null)
  useEffect(() => () => clearInterval(poll.current), [])
  const check = useCallback(async (force = false) => {
    if (!q) return
    const r = await api.historyCheck(q.start, q.end, force)
    if (!r || r._offline || r._error || r.error) { setJob({ error: r?._error || r?.error || 'The Garuda server is not reachable.' }); return }
    setJob(r)
    clearInterval(poll.current)
    poll.current = setInterval(async () => {
      const st = await api.historyCheckStatus()
      if (!st || st._offline) return
      setJob(st)
      if (!st.running) { clearInterval(poll.current); search(q) }
    }, 2000)
  }, [q, search])
  return { query: q, data, items: data?.items || [], summary: data?.summary || null, state, error, search, excel, check, job }
}

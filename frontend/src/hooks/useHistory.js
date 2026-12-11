import { useCallback } from 'react'
import { api } from '@/lib/api'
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
    items: r.data?.items || [], months: r.data?.months || [], members: r.data?.members || [],
    state: r.state, error: r.error, reload: r.reload, remove,
  }
}

/* One saved report (full text + layout data). */
export function useHistoryItem(id) {
  return useRequest(() => api.historyItem(id), [id], { enabled: !!id })
}

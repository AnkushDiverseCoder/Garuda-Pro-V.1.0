import { useCallback } from 'react'
import { api } from '@/lib/api'
import { useRequest } from './useRequest'

/* Today's last result of scan `key` for this user (reappears after a refresh).
   Returns { found, payload, at, clear, reload, state }. */
export function useLastScan(key) {
  const r = useRequest(() => api.lastScan(key), [key], { enabled: !!key })
  const { reload } = r
  const clear = useCallback(async () => { await api.clearLastScan(key); return reload() }, [key, reload])
  return { ...r, found: !!r.data?.found, payload: r.data?.payload || null, at: r.data?.at || '', clear }
}

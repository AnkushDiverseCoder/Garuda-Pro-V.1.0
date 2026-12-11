import { api } from '@/lib/api'
import { useRequest } from './useRequest'

/* Is THIS user's Zerodha Kite connected today? {connected, user, source}
   The server caches the answer for 30 s, so polling every minute is cheap. */
export function useKiteStatus({ pollMs = 60_000 } = {}) {
  const r = useRequest(() => api.kiteStatus(), [], { pollMs })
  return { ...r, connected: !!r.data?.connected, kiteUser: r.data?.user || '', source: r.data?.source || '' }
}

/* Is Kite / Claude set up for this user? {kite:{ok,reason}, claude:{ok,reason}} */
export function useSetupStatus() {
  return useRequest(() => api.setupStatus(), [])
}

import { api } from '@/lib/api'
import { useKiteStatus } from './useKite'
import { useRequest } from './useRequest'
import { useShared } from './useShared'

/* Option Chain page: the chain for one underlying + expiry, refreshed every
   minute (Zerodha data, no AI cost). Needs Zerodha connected. */
export function useOptionChain(u, expiry) {
  const { connected } = useKiteStatus()
  const r = useRequest(() => api.ocChain(u, expiry), [u, expiry], { enabled: connected && !!u, pollMs: 60_000 })
  return { data: r.data?.rows ? r.data : null, state: r.state, error: r.error || r.data?.error, reload: r.reload }
}

/* Nifty50 / BankNifty / Sensex + every F&O stock (one request, shared). */
export function useChainUnderlyings() {
  const { connected } = useKiteStatus()
  const r = useShared('oc-underlyings', api.ocUnderlyings, { enabled: connected })
  return { indices: r.data?.indices || [], stocks: r.data?.stocks || [] }
}

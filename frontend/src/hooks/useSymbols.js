import { api } from '@/lib/api'
import { useRequest } from './useRequest'

let cache = null   // the list is ~2,000+ names and changes rarely — fetch once per visit

/* Every NSE equity symbol (needs Kite). Returns { symbols, state }. */
export function useSymbols() {
  const r = useRequest(async () => {
    if (cache) return { symbols: cache }
    const res = await api.symbols()
    if (Array.isArray(res?.symbols) && res.symbols.length) cache = res.symbols
    return res
  }, [])
  return { ...r, symbols: r.data?.symbols || [] }
}

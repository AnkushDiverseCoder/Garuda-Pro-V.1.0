import { useEffect, useState } from 'react'
import { BREADTH, GAINERS, INDICES, LOSERS, PANCHANG, PCR, VIX } from '@/data/dummy'
import { computeTrend, marketStatus } from '@/lib/market'
import { quoteOfTheDay } from '@/lib/motivation'

/*
  Shared market data + logic hooks — the ONE place each piece of logic lives.
  Widgets read data only through these hooks. Phase 1 returns DUMMY data;
  going live later means changing only these functions (widgets stay the same).
  Every hook returns { data, isDummy }.
*/
const dummy = (data) => ({ data, isDummy: true })

export const useIndices = () => dummy(INDICES)
export const useBreadth = () => dummy(BREADTH)
export const useVix = () => dummy(VIX)
export const usePcr = () => dummy(PCR)
export const usePanchang = () => dummy(PANCHANG)
export const useMovers = (kind = 'gainers', limit = 5) => dummy((kind === 'losers' ? LOSERS : GAINERS).slice(0, limit))

/* Market Trend score = breadth + NIFTY move + PCR (recipe in lib/market.js) */
export function useMarketTrend() {
  const { data: breadth } = useBreadth()
  const { data: indices } = useIndices()
  const { data: pcr } = usePcr()
  const nifty = indices.find((i) => i.nm === 'NIFTY 50') || indices[0]
  return dummy(computeTrend(breadth, nifty.pct, pcr.value))
}

/* Live clock (IST) — ticks every `ms` */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const id = setInterval(() => setNow(new Date()), ms); return () => clearInterval(id) }, [ms])
  return now
}

/* NSE session status (open / auction / F&O only / closed) — pure clock maths */
export function useMarketSession() {
  const now = useNow(1000)
  return { data: { ...marketStatus(now), now }, isDummy: false }
}

export const useQuoteOfTheDay = () => ({ data: quoteOfTheDay(), isDummy: false })

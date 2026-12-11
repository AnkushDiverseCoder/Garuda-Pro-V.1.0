import { LineChart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { tvUrl } from '@/lib/tradingview'

/* One click from a name to its TradingView chart. Uses the verified symbol map
   in lib/tradingview.js; when it cannot be sure of a symbol it shows nothing
   rather than a link to "symbol not found" (same rule as the old app). */
export function TvLink({ name, tf, label = false, className }) {
  const url = tvUrl(name, tf)
  if (!url) return null
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}
      title={`Open ${name} on TradingView`} aria-label={`Open ${name} on TradingView`}
      className={cn('ml-1.5 inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-1.5 py-0.5 align-middle text-[10.5px] font-semibold leading-none text-muted-foreground transition-colors hover:border-foreground hover:bg-primary hover:text-primary-foreground [&_svg]:size-3', label && 'px-2', className)}>
      <LineChart />{label && <span>Chart</span>}
    </a>
  )
}

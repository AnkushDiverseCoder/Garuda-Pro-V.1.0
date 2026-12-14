import { useNavigate } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight, BellPlus, LineChart, Radar } from 'lucide-react'
import { cn } from '@/lib/utils'
import { tvUrl } from '@/lib/tradingview'
import { inr, sign } from '@/lib/market'
import { SegmentedProgress } from '@/components/ui'
import { WidgetMenu } from '@/components/common'

/* One stock row (Be.run "My Habits" style). `actions` overrides the … menu.
   Default menu (14 Dec 2026): chart on TradingView, option scan of this stock,
   price alert in My Watchlist. */
export function MoverRow({ sym, ltp, pct, actions, className }) {
  const go = useNavigate()
  const chart = tvUrl(sym)
  const up = pct >= 0
  const seg = Math.min(10, Math.max(1, Math.round(Math.abs(pct) * 2)))
  return (
    <div className={cn('flex items-center gap-3 rounded-2xl bg-muted px-3 py-2.5 sm:px-4', className)}>
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full text-[11px] font-bold', up ? 'bg-sand-soft' : 'bg-coral-soft text-coral')}>
        {sym.slice(0, 2)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{sym}</p>
        <p className="text-xs text-muted-foreground">LTP ₹{inr(ltp)}</p>
      </div>
      <div className="hidden items-center gap-3 sm:flex">
        <span className="text-xs text-muted-foreground">Change:</span>
        <SegmentedProgress value={seg} max={10} tone={up ? 'green' : 'coral'} label={`${sym} move`} />
      </div>
      <span className={cn('flex w-[4.5rem] items-center justify-end gap-0.5 text-sm font-bold', up ? 'text-success' : 'text-danger')}>
        {up ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}{sign(pct)}{pct.toFixed(2)}%
      </span>
      <WidgetMenu label={`${sym} actions`} items={actions ?? [
        ...(chart ? [{ label: 'Open chart', icon: <LineChart />, onSelect: () => window.open(chart, '_blank', 'noopener,noreferrer') }] : []),
        { label: 'Run a scan', icon: <Radar />, onSelect: () => go(`/app/scanner/options/buying?t=stock&s=${encodeURIComponent(sym)}`) },
        { label: 'Set alert', icon: <BellPlus />, onSelect: () => go(`/app/watchlist?add=${encodeURIComponent(sym)}`) },
      ]} />
    </div>
  )
}

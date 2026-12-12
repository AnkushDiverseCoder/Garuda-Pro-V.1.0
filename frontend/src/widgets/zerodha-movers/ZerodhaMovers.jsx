import { Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton } from '@/components/ui'
import { usePortfolio, rupees } from '@/hooks/usePortfolio'

function List({ title, rows, field }) {
  const max = Math.max(1, ...rows.map((r) => Math.abs(r[field])))
  return (
    <div className="rounded-2xl bg-muted/50 p-4">
      <b className="text-sm">{title}</b>
      <div className="mt-3 space-y-2.5">
        {rows.length ? rows.map((r) => {
          const v = r[field]
          return (
            <div key={r.symbol} className="text-sm">
              <div className="flex justify-between gap-2"><b>{r.symbol}</b><span className={cn('tabular-nums font-semibold', v > 0 ? 'text-success' : v < 0 ? 'text-danger' : '')}>{v > 0 ? '+' : ''}{v.toFixed(2)}% <span className="font-normal text-muted-foreground">{rupees(field === 'day_pct' ? r.day_change : r.pnl, { short: true })}</span></span></div>
              <div className="mt-1 h-1.5 rounded-full bg-muted"><div className={cn('h-1.5 rounded-full', v >= 0 ? 'bg-success' : 'bg-danger')} style={{ width: `${(Math.abs(v) / max) * 100}%` }} /></div>
            </div>
          )
        }) : <p className="text-xs text-muted-foreground">None</p>}
      </div>
    </div>
  )
}

/* Best and worst stocks — overall since you bought, and today. */
export function ZerodhaMovers({ className, count = 5 }) {
  const { stocks, state } = usePortfolio()
  if (!stocks.length) return state === 'loading' ? <Skeleton className={cn('h-72 w-full rounded-3xl', className)} /> : null
  const by = (k) => [...stocks].sort((a, b) => b[k] - a[k])
  const overall = by('pnl_pct'), today = by('day_pct')
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <h3 className="flex items-center gap-2 pb-3 text-lg font-semibold"><Trophy className="size-5" />Top gainers and losers</h3>
      <div className="grid gap-3 md:grid-cols-2">
        <List title="Best since you bought" rows={overall.filter((s) => s.pnl_pct > 0).slice(0, count)} field="pnl_pct" />
        <List title="Worst since you bought" rows={overall.filter((s) => s.pnl_pct < 0).reverse().slice(0, count)} field="pnl_pct" />
        <List title="Best today" rows={today.filter((s) => s.day_pct > 0).slice(0, count)} field="day_pct" />
        <List title="Worst today" rows={today.filter((s) => s.day_pct < 0).reverse().slice(0, count)} field="day_pct" />
      </div>
    </Card>
  )
}

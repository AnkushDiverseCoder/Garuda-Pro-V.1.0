import { TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { inr, sign } from '@/lib/market'
import { Card } from '@/components/ui'

/* One index price tile — usable alone anywhere. */
export function IndexTile({ nm, px, ch, pct, className }) {
  const has = px != null && ch != null && pct != null
  const up = !has || ch >= 0
  return (
    <Card className={cn('min-w-[170px] snap-start p-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{nm}</span>
        <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full', !has ? 'bg-muted text-muted-foreground' : up ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
          {up ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
        </span>
      </div>
      <p className="mt-2 text-xl font-bold tracking-tight">{has ? inr(px) : '—'}</p>
      {has
        ? <p className={cn('text-xs font-semibold', up ? 'text-success' : 'text-danger')}>{sign(ch)}{inr(ch)} · {sign(pct)}{pct.toFixed(2)}%</p>
        : <p className="text-xs font-semibold text-muted-foreground">Waiting for live data</p>}
    </Card>
  )
}

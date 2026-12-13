import { ArrowDownRight, ArrowUpRight, History } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Card, Skeleton } from '@/components/ui'
import { TvLink, niceDate } from '@/components/common'
import { GRADES, useQualityList } from '@/hooks/useQualityList'

/* "What changed" — which stocks newly became a Strong company and which
   dropped out, over the last 120 days (moves into / out of Strong only;
   Watchlist ↔ Avoid moves are counted). Changes come with quarterly results. */
export function QualityChanges({ className, limit = 12 }) {
  const { changes, rows, state } = useQualityList()
  if (!rows.length && state === 'loading') return <Skeleton className={cn('h-40 w-full rounded-3xl', className)} />
  const inn = changes.filter((c) => c.to === 'investable')
  const out = changes.filter((c) => c.from === 'investable' && c.to !== 'investable')
  const other = changes.length - inn.length - out.length
  const List = ({ items, up }) => (
    <div className="min-w-0 flex-1">
      <h4 className={cn('mb-2 flex items-center gap-1.5 text-sm font-semibold', up ? 'text-success' : 'text-danger')}>
        {up ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}
        {up ? 'Became a Strong company' : 'Dropped out of Strong'} <Badge variant="muted">{items.length}</Badge>
      </h4>
      {!items.length && <p className="rounded-xl bg-muted/60 p-3 text-xs text-muted-foreground">None in the last 120 days.</p>}
      <ul className="space-y-1.5">
        {items.slice(0, limit).map((c) => (
          <li key={`${c.symbol}-${c.date}`} className="flex min-w-0 items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-sm">
            <b className="truncate">{c.symbol}</b><TvLink name={c.symbol.replace(/-/g, '_')} />
            <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">{c.company}</span>
            <span className="shrink-0 text-[11px] text-muted-foreground">
              {up ? (c.from ? `from ${GRADES[c.from]?.short}` : 'new in NIFTY 500') : `now ${GRADES[c.to]?.short}`} · {niceDate(c.date)}
            </span>
          </li>
        ))}
      </ul>
      {items.length > limit && <p className="mt-1.5 text-xs text-muted-foreground">+ {items.length - limit} more</p>}
    </div>
  )
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><History className="size-5" />What changed</h3>
        <span className="text-xs text-muted-foreground">last 120 days · grades move only when new quarterly results come in</span>
      </div>
      {!changes.length ? (
        <p className="rounded-2xl bg-muted/60 p-5 text-sm text-muted-foreground">No changes recorded yet. From now on, every time a company moves into or out of the Strong list (usually after its quarterly results) it shows here with the date.</p>
      ) : (
        <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
          <List items={inn} up />
          <List items={out} />
        </div>
      )}
      {other > 0 && <p className="mt-3 text-xs text-muted-foreground">{other} other move{other === 1 ? '' : 's'} between Watchlist and Avoid.</p>}
    </Card>
  )
}

import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { Button, Card, CardHeader, CardTitle, Skeleton } from '@/components/ui'
import { PctText } from '@/components/common'
import { useSectorMoney } from '@/hooks/useSectors'

/* The top money-in and money-out sectors at a glance (owner, 30 Dec 2026).
   Same data and rules as the Sectors page (hooks/useSectors.js). A row opens that
   sector; `to` = the full page. `gridClassName` sets how the two lists sit. */
export function SectorMoney({ title = 'Sector Rotation', limit = 3, to = '/app/markets/sectors', gridClassName = 'sm:grid-cols-2', className }) {
  const { moneyIn, moneyOut, ready, state, error, asOf } = useSectorMoney(limit)
  const failed = state === 'error' || state === 'offline'
  return (
    <Card className={className}>
      <CardHeader className="flex-wrap items-center">
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">This week, sectors against NIFTY 50{asOf ? ` · as of ${asOf.slice(11, 16)}` : ''}</p>
        </div>
        <Button asChild variant="soft" size="sm"><Link to={to}>See all sectors <ArrowRight /></Link></Button>
      </CardHeader>
      <div className="px-6 pb-6">
        {ready ? (
          <div className={cn('grid gap-4 lg:gap-5', gridClassName)}>
            <List label="Money In" hint="bullish" up rows={moneyIn} to={to} empty="No sector has clear money coming in this week." />
            <List label="Money Out" hint="bearish" rows={moneyOut} to={to} empty="No sector is clearly losing money this week." />
          </div>
        ) : state === 'loading' ? <Skeleton className="h-48 w-full rounded-2xl" /> : (
          <p className="rounded-2xl bg-muted px-4 py-8 text-center text-sm text-muted-foreground">{failed && error ? error : 'Waiting for live data from Zerodha.'}</p>
        )}
      </div>
    </Card>
  )
}

function List({ label, hint, up = false, rows, to, empty }) {
  const Icon = up ? ArrowUpRight : ArrowDownRight
  const tone = up ? 'text-success' : 'text-danger'
  return (
    <section aria-label={label} className="min-w-0">
      <h4 className={cn('mb-2.5 flex items-center gap-1 text-sm font-bold', tone)}><Icon className="size-4" />{label}<span className="font-normal text-muted-foreground">· {hint}</span></h4>
      <div className="space-y-2.5">
        {rows.map((s, i) => (
          <Link key={s.name} to={`${to}?s=${encodeURIComponent(s.name)}`} title={`Open ${s.name}`}
            className="flex items-center gap-3 rounded-2xl bg-muted px-3 py-2.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:px-4">
            <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold', up ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>{i + 1}</span>
            <span className="min-w-0 flex-1">
              <b className="block truncate text-sm font-semibold">{s.name}</b>
              <span className="block text-xs text-muted-foreground">Today <PctText v={s.d1} className="font-semibold" /></span>
            </span>
            <span className="text-right text-xs text-muted-foreground">1 week<PctText v={s.w1} className="block text-sm font-bold" /></span>
          </Link>
        ))}
        {!rows.length && <p className="rounded-2xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">{empty}</p>}
      </div>
    </section>
  )
}

import { useMemo, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, GrowthChart, Input, Skeleton } from '@/components/ui'
import { usePortfolio, projectFuture, rupees } from '@/hooks/usePortfolio'

const YEARS = [1, 3, 5, 10, 20]
const RATES = [8, 12, 15]

/* Future value: today's value + the active SIPs, at a careful / normal / good
   yearly return. A projection only — the market does not move in a straight line. */
export function ZerodhaFuture({ className }) {
  const { totals: t, state } = usePortfolio()
  const [years, setYears] = useState(10)
  const [sip, setSip] = useState(null)        // null = use the real SIP total
  const monthly = sip ?? (t?.monthly_sip || 0)
  const rows = useMemo(() => projectFuture({ start: t?.value || 0, monthly, years, rates: RATES }), [t?.value, monthly, years])
  if (!t) return state === 'loading' ? <Skeleton className={cn('h-80 w-full rounded-3xl', className)} /> : null
  const end = rows[rows.length - 1]
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Sparkles className="size-5" />Future value</h3>
        <div className="ml-auto flex rounded-full bg-muted p-1 text-xs font-semibold">
          {YEARS.map((y) => (
            <button key={y} type="button" onClick={() => setYears(y)}
              className={cn('rounded-full px-3 py-1.5', years === y ? 'bg-card shadow-soft' : 'text-muted-foreground')}>{y}y</button>
          ))}
        </div>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">{t.monthly_sip > 0 ? 'Monthly SIP added' : 'Add every month (try an amount)'}</span>
        <Input type="number" min="0" step="500" value={Math.round(monthly)} onChange={(e) => setSip(Math.max(0, Number(e.target.value) || 0))}
          className="h-8 w-32 tabular-nums" aria-label="Monthly SIP amount" />
        {sip != null && <button type="button" className="text-xs underline" onClick={() => setSip(null)}>{t.monthly_sip > 0 ? `use my running SIPs (${rupees(t.monthly_sip)})` : 'reset to ₹0'}</button>}
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-muted/60 p-3"><p className="text-xs text-muted-foreground">You put in (by {years}y)</p><p className="text-lg font-bold tabular-nums">{rupees(end.invested, { short: true })}</p></div>
        {[['Careful 8%', 'r8'], ['Normal 12%', 'r12'], ['Good 15%', 'r15']].map(([l, k]) => (
          <div key={k} className="rounded-2xl bg-muted/60 p-3"><p className="text-xs text-muted-foreground">{l} a year</p><p className="text-lg font-bold tabular-nums">{rupees(end[k], { short: true })}</p></div>
        ))}
      </div>
      <GrowthChart data={rows} height={250} fmtY={(v) => rupees(v, { short: true })}
        series={[{ name: 'Good 15%', key: 'r15', tone: 'primary' }, { name: 'Normal 12%', key: 'r12', tone: 'coral', area: true }, { name: 'Careful 8%', key: 'r8', tone: 'sand' }, { name: 'Money put in', key: 'invested', tone: 'ink' }]} />
      <p className="mt-2 text-xs text-muted-foreground">Starts from today’s value {rupees(t.value, { short: true })}{monthly > 0 ? ` and adds ${rupees(monthly)} every month` : ' with nothing added each month'}. A projection, not a promise — real returns go up and down.</p>
    </Card>
  )
}

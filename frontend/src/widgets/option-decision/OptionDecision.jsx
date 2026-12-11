import { CircleCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Card } from '@/components/ui'

const LEGS = {
  buying: { call: 'Call Buy', put: 'Put Buy', straddle: 'Long Straddle' },
  selling: { call: 'Call Sell · Bear Call Spread', put: 'Put Sell · Bull Put Spread', straddle: 'Short Straddle · Iron Fly' },
}
const HEDGED = { 'CALL SELL': 'Bear Call Spread', 'PUT SELL': 'Bull Put Spread', 'SHORT STRADDLE': 'Iron Fly' }

/* The scan's answer on one card: the trade chosen and the three probabilities
   (the highest marked ✅). Reads only what the report itself says. */
export function OptionDecision({ side = 'buying', result, usdInr = 88, className }) {
  if (!result) return null
  const { decision, probs = {}, best, label, spot, expiry, lot_size: lot, as_of: asOf, cost_usd: cost } = result
  const legs = LEGS[side] || LEGS.buying
  const keys = Object.keys(legs).filter((k) => probs[k] != null)
  const meta = [
    spot != null && ['Spot', Number(spot).toLocaleString('en-IN')],
    expiry && ['Expiry', new Date(`${expiry}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })],
    lot && ['Lot size', lot],
    asOf && ['Data at', String(asOf).slice(11, 16)],
    cost != null && ['Scan cost', `≈ ₹${(cost * usdInr).toFixed(1)}`],
  ].filter(Boolean)

  return (
    <Card className={cn('grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-8', className)}>
      <div className="min-w-0 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Decision · {label}</p>
        <p className="text-3xl font-bold tracking-tight sm:text-4xl">{decision || 'See the report'}</p>
        {HEDGED[decision] && <Badge variant="butter">Hedged — {HEDGED[decision]}, never naked</Badge>}
        <dl className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm">
          {meta.map(([k, v]) => (
            <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>
          ))}
        </dl>
      </div>
      <div className="min-w-0 space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Probability of each trade</p>
        {keys.length === 0 && <p className="text-sm text-muted-foreground">The probabilities are in the report below.</p>}
        {keys.map((k) => {
          const top = k === best
          return (
            <div key={k} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className={cn('flex min-w-0 items-center gap-1.5', top ? 'font-semibold' : 'text-muted-foreground')}>
                  {legs[k]}{top && <CircleCheck className="size-4 shrink-0" aria-label="highest" />}
                </span>
                <span className={cn('tabular-nums', top ? 'text-2xl font-bold' : 'text-lg font-semibold text-muted-foreground')}>{probs[k]}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div className={cn('h-full rounded-full', top ? 'bg-primary' : 'bg-foreground/25')} style={{ width: `${Math.min(100, probs[k])}%` }} />
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  )
}

import { AlertTriangle, CheckCircle2, HeartPulse, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton } from '@/components/ui'
import { usePortfolio, usePortfolioTrend } from '@/hooks/usePortfolio'

const LOOK = {
  warn: { icon: <AlertTriangle />, box: 'border-primary/50 bg-primary-soft' },
  info: { icon: <Info />, box: 'border-sand bg-sand-soft' },
  good: { icon: <CheckCircle2 />, box: 'border-border bg-muted/60' },
}

/* Portfolio health check — plain warnings about concentration, big losses,
   weak long-term trend, pledged and undelivered shares. */
export function ZerodhaHealth({ className }) {
  const { health, totals, state } = usePortfolio()
  const tr = usePortfolioTrend()
  if (!totals) return state === 'loading' ? <Skeleton className={cn('h-60 w-full rounded-3xl', className)} /> : null
  const order = { warn: 0, info: 1, good: 2 }
  const all = [...health, ...tr.health].sort((a, b) => order[a.tone] - order[b.tone])
  const warns = all.filter((h) => h.tone === 'warn').length
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><HeartPulse className="size-5" />Portfolio health check</h3>
        <span className="ml-auto rounded-full bg-muted px-3 py-1 text-xs font-semibold">{warns ? `${warns} thing${warns > 1 ? 's' : ''} to look at` : 'All clear'}</span>
      </div>
      <div className="space-y-2.5">
        {all.map((h, i) => (
          <div key={i} className={cn('flex gap-3 rounded-2xl border p-3 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0', (LOOK[h.tone] || LOOK.info).box)}>
            {(LOOK[h.tone] || LOOK.info).icon}
            <div><p className="font-semibold">{h.title}</p><p className="text-muted-foreground">{h.text}</p></div>
          </div>
        ))}
        {tr.state === 'loading' && !tr.ready && <p className="text-xs text-muted-foreground">Checking the 200-day average and 52-week high of each stock…</p>}
      </div>
    </Card>
  )
}

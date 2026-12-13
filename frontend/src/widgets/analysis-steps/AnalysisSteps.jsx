import { ArrowRight, CheckCircle2, Clock3, Loader2, RefreshCw, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button, Card, Skeleton } from '@/components/ui'
import { GRADES, useQualityList } from '@/hooks/useQualityList'

/* My Analysis — the two-step picture at the top of the page:
   Part 1 (company checks → Investable list) and Part 2 (chart entry scan on
   that list). `onPick(grade)` opens that group in the list below. */
export function AnalysisSteps({ onPick, className }) {
  const { counts, total, builtAt, refresh, refreshing, state, rows } = useQualityList()
  if (!rows.length && state === 'loading') return <Skeleton className={cn('h-60 w-full rounded-3xl', className)} />
  return (
    <div className={cn('grid grid-cols-1 gap-4 lg:gap-5 xl:grid-cols-[1.4fr_auto_1fr] 2xl:gap-6', className)}>
      <Card className="p-4 sm:p-6">
        <div className="flex flex-wrap items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><ShieldCheck className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Part 1 · What to buy</p>
            <h3 className="text-lg font-semibold">Good companies only</h3>
            <p className="text-sm text-muted-foreground">All {total || 500} NIFTY 500 stocks are checked with the 6 company checks below.</p>
          </div>
          <Button variant="soft" size="sm" onClick={refresh} disabled={refreshing}>
            {refreshing ? <Loader2 className="animate-spin" /> : <RefreshCw />}{refreshing ? 'Checking…' : 'Check again'}
          </Button>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {Object.entries(GRADES).map(([g, m]) => (
            <button key={g} type="button" onClick={() => onPick?.(g)}
              className="rounded-2xl border border-border/70 bg-card p-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Badge variant={m.tone}>{m.label}</Badge>
              <p className="mt-1.5 text-3xl font-bold tabular-nums">{counts[g] ?? 0}</p>
              <p className="text-[11px] leading-snug text-muted-foreground">{m.text}</p>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">
          {builtAt ? `Last checked ${builtAt} IST · ` : ''}company figures change only after quarterly results, so once a day is enough.
        </p>
      </Card>

      <div className="hidden items-center justify-center xl:flex" aria-hidden><ArrowRight className="size-7 text-muted-foreground" /></div>

      <Card tone="sand" className="p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-card"><Clock3 className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Part 2 · When to buy</p>
            <h3 className="text-lg font-semibold">Final entry scan</h3>
            <p className="text-sm text-muted-foreground">Our own chart concepts — H_M Combo, Garuda KISS Pro and more — will scan <b>only the {counts.investable ?? 0} Investable stocks</b> and say Ready to buy, Wait or Exit.</p>
          </div>
        </div>
        <ul className="mt-4 space-y-1.5 text-sm">
          {['Long term (weekly chart) and Swing (daily chart)', 'Runs once a day after the market closes', 'Rules to be settled together with you first'].map((t) => (
            <li key={t} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-muted-foreground" />{t}</li>
          ))}
        </ul>
        <Badge variant="ink" className="mt-4">Coming after our discussion</Badge>
      </Card>
    </div>
  )
}

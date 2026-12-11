import { Eye } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton } from '@/components/ui'
import { MoodChip, SignedNum, niceDate } from '@/components/common'
import { useFiiDii } from '@/hooks/useFlows'

/* Light card in light mode, the charcoal card in dark mode (owner, 11 Dec). */
const SHELL = 'relative isolate overflow-clip p-6 sm:p-8 dark:border-transparent dark:bg-hero dark:text-hero-foreground dark:shadow-lift'
const SOFT = 'text-muted-foreground dark:text-white/60'
const TILE = 'bg-muted/60 dark:bg-white/[.07]'

/* Four vertical bars per group: the value sits on top in big type, the
   label underneath in small type (inspiration: the "Report" card).
   up = gains if the market rises → green; down → red (market colours only). */
function VBars({ bars }) {
  return (
    <div className="grid grid-cols-4 gap-2 sm:gap-3" role="img"
      aria-label={bars.map((b) => `${b.label} ${b.value == null ? 'not available' : `${Math.round(b.value)}%`}`).join(', ')}>
      {bars.map((b) => {
        const v = b.value == null ? 0 : Math.max(0, Math.min(100, b.value))
        return (
          <div key={b.label} className="flex min-w-0 flex-col items-center">
            <span className={cn('text-xl font-bold tabular-nums leading-none sm:text-2xl', b.up ? 'text-success' : 'text-danger')}>
              {b.value == null ? '—' : `${Math.round(b.value)}%`}
            </span>
            <div className="relative mt-2 h-28 w-full max-w-14 overflow-hidden rounded-xl bg-muted ring-1 ring-inset ring-border/60 dark:bg-white/[.05] dark:ring-white/10 sm:h-32">
              <div aria-hidden className="absolute inset-x-0 top-1/2 border-t border-dashed border-foreground/25 dark:border-white/25" />
              <div
                className={cn('absolute inset-x-1 bottom-1 rounded-lg bg-gradient-to-t transition-[height] duration-700',
                  b.up ? 'from-success to-success/40' : 'from-danger to-danger/40')}
                style={{ height: `calc(${v}% - 0.5rem)` }}
              />
            </div>
            <span className={cn('mt-2 text-center text-[11px] leading-tight', SOFT)}>{b.label}</span>
          </div>
        )
      })}
    </div>
  )
}

/* "What each group sees in the market" — the banner on top of FII / DII.
   One plain headline + a card per group (FII, DII, Pro, Retail & HNI). */
export function MarketView({ date = '', className }) {
  const { parties, headline, asOf, state } = useFiiDii(date)
  if (!parties.length) return state === 'loading' ? <Skeleton className={cn('h-72 w-full rounded-3xl', className)} /> : null
  return (
    <Card className={cn(SHELL, className)}>
      <div aria-hidden className="absolute -right-20 -top-24 -z-10 size-72 rounded-full bg-hero-glow/25 blur-3xl dark:bg-hero-glow/20" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-80">
          <p className={cn('flex items-center gap-2 text-xs font-semibold uppercase tracking-wide', SOFT)}><Eye className="size-4 text-coral dark:text-primary" />Market view by who is trading</p>
          <h2 className="mt-2 text-xl font-semibold leading-snug sm:text-2xl">{headline}</h2>
        </div>
        <p className={cn('text-right text-xs', SOFT)}>NSE positions as on<br /><b className="text-foreground dark:text-white">{niceDate(asOf, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</b></p>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4 lg:gap-4">
        {parties.map((p) => {
          const v = p.view
          const fut = v.fut_long_pct, opt = v.opt_bull_pct
          return (
            <div key={p.key} className={cn('flex flex-col rounded-2xl p-4 sm:p-5', TILE)}>
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{p.label}</p>
                  <p className={cn('text-[11px]', SOFT)}>{p.who}</p>
                </div>
                <MoodChip mood={v.mood} strength={v.strength} />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-4xl font-semibold tracking-tight tabular-nums sm:text-5xl">{Math.round(v.score)}</span>
                <span className={cn('text-xs', SOFT)}>/ 100 view score<br />0 = all selling · 100 = all buying</span>
              </div>
              <div className="mt-4"><VBars bars={[
                { label: 'Futures buys', value: fut, up: true },
                { label: 'Futures sells', value: fut == null ? null : 100 - fut, up: false },
                { label: 'Options rising side', value: opt, up: true },
                { label: 'Options falling side', value: opt == null ? null : 100 - opt, up: false },
              ]} /></div>
              <p className={cn('mt-4 flex-1 text-xs leading-relaxed', SOFT)}>{v.reason}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border/70 pt-3 dark:border-white/10">
                <div>
                  <p className={cn('text-[11px]', SOFT)}>Net index futures</p>
                  <SignedNum v={v.fut_net} className="text-base font-bold" />
                </div>
                <div>
                  <p className={cn('text-[11px]', SOFT)}>Buy share vs yesterday</p>
                  {v.fut_long_pct_chg != null ? <SignedNum v={v.fut_long_pct_chg} d={1} unit=" pts" className="text-base font-bold" /> : <span className={SOFT}>—</span>}
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <p className={cn('mt-4 text-[11px]', SOFT)}>How we read it: view score = 60% the share of index-futures positions that are buys + 40% the share of index-option positions that gain if the market rises. Above 55 = bullish, below 45 = bearish. “Hedged” = buying futures but insuring heavily with options (or the reverse). The dashed line on each bar is 50%. A reading of positions, not a forecast.</p>
    </Card>
  )
}

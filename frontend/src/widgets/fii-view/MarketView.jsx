import { Eye } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton } from '@/components/ui'
import { BuyMeter, MoodChip, SignedNum, niceDate } from '@/components/common'
import { useFiiDii } from '@/hooks/useFlows'

/* "What each group sees in the market" — the banner on top of FII / DII.
   One plain headline + a card per group (FII, DII, Pro, Retail & HNI). */
export function MarketView({ className }) {
  const { parties, headline, asOf, state } = useFiiDii()
  if (!parties.length) return state === 'loading' ? <Skeleton className={cn('h-72 w-full rounded-3xl', className)} /> : null
  return (
    <Card tone="dark" className={cn('relative isolate overflow-clip p-6 sm:p-8', className)}>
      <div aria-hidden className="absolute -right-20 -top-24 -z-10 size-72 rounded-full bg-hero-glow/20 blur-3xl" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-80">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-white/60"><Eye className="size-4 text-primary" />Market view by who is trading</p>
          <h2 className="mt-2 text-xl font-semibold leading-snug sm:text-2xl">{headline}</h2>
        </div>
        <p className="text-right text-xs text-white/60">NSE positions as on<br /><b className="text-white">{niceDate(asOf, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}</b></p>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {parties.map((p) => {
          const v = p.view
          return (
            <div key={p.key} className="flex flex-col rounded-2xl bg-white/[.07] p-4">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <b className="text-base">{p.label}</b>
                  <p className="text-[11px] text-white/50">{p.who}</p>
                </div>
                <MoodChip mood={v.mood} strength={v.strength} />
              </div>
              <BuyMeter dark className="mt-4" value={v.fut_long_pct} label="Index futures: buys" />
              <BuyMeter dark className="mt-3" value={v.opt_bull_pct} label="Index options: on the rising side" />
              <p className="mt-3 flex-1 text-xs leading-relaxed text-white/75">{v.reason}</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-white/10 pt-3 text-[11px] text-white/60">
                <span>Net futures <SignedNum v={v.fut_net} className="font-semibold" /></span>
                {v.fut_long_pct_chg != null && <span>Buy share <SignedNum v={v.fut_long_pct_chg} d={1} unit=" pts" className="font-semibold" /></span>}
              </div>
            </div>
          )
        })}
      </div>
      <p className="mt-4 text-[11px] text-white/50">How we read it: the share of each group’s index-futures positions that are buys (60%) and the share of its index-option positions that gain if the market rises (40%). Above 55 = bullish, below 45 = bearish. “Hedged” = buying futures but insuring heavily with options (or the reverse). A reading of positions, not a forecast.</p>
    </Card>
  )
}

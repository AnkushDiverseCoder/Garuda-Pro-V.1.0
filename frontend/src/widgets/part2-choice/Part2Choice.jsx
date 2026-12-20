import { Crosshair, Loader2, RotateCcw, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui'
import { useEntryScan } from '@/hooks/useEntryScan'
import { useReversalCount } from '@/hooks/useEarlyReversal'
import { useFamilyCount } from '@/hooks/useFamily'

/* My Analysis → Part 2: pick one of the scans (owner, 20 Dec 2026). The scan below changes, the
   screen system stays the same. value / onChange come from the page. Each card shows its count of
   fresh signals in the shared Strong scan (NIFTY 500 + IPOs). */
export const PART2_CHOICES = [
  { key: 'trend', n: 1, title: 'Trend Pullback', icon: Crosshair,
    text: 'Buy a strong stock that is already going up, after a small dip.' },
  { key: 'reversal', n: 2, title: 'Early Reversal', icon: RotateCcw,
    text: 'Buy a strong stock that is still falling, when the daily chart shows a turn up. Small quantity.' },
  { key: 'family', n: 3, title: 'Family Agrees', icon: Users,
    text: 'Buy when the monthly and weekly RSI are strong and the daily RSI gives the entry. Full quantity.' },
]

export function Part2Choice({ value, onChange, className }) {
  const s = useEntryScan('daily')
  const rev = useReversalCount()
  const fam = useFamilyCount()
  const entries = s.rows.filter((x) => x.mw?.status === 'entry' || x.wd?.status === 'entry').length
  const count = {
    trend: s.rows.length ? `${entries} ENTRY now` : null,
    reversal: rev.ready ? `${rev.n} new` : s.rows.length ? 'after the next scan' : null,
    family: fam.ready ? `${fam.n} buy` : s.rows.length ? 'after the next scan' : null,
  }
  return (
    <div role="tablist" aria-label="Part 2 scan" className={cn('grid grid-cols-1 gap-2 sm:grid-cols-3 lg:gap-3', className)}>
      {PART2_CHOICES.map((c) => {
        const on = value === c.key
        const Icon = c.icon
        return (
          <button key={c.key} type="button" role="tab" aria-selected={on} disabled={c.soon} onClick={() => onChange(c.key)}
            className={cn('flex flex-col gap-1.5 rounded-2xl border-2 bg-card p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              on ? 'border-foreground shadow-soft' : 'border-transparent hover:border-border',
              c.soon && 'cursor-not-allowed opacity-60 hover:border-transparent')}>
            <span className="flex items-center gap-2">
              <span className={cn('flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold', on ? 'bg-foreground text-background' : 'bg-muted text-muted-foreground')}>{c.n}</span>
              <Icon className="size-4" />
              <b className="text-base">{c.title}</b>
              {c.soon ? <Badge variant="muted" className="ml-auto">Coming soon</Badge>
                : s.building ? <Loader2 className="ml-auto size-4 animate-spin text-muted-foreground" />
                : count[c.key] && <Badge variant={/^0 /.test(count[c.key]) || !/^\d/.test(count[c.key]) ? 'muted' : 'butter'} className="ml-auto tabular-nums">{count[c.key]}</Badge>}
            </span>
            <span className="text-sm text-muted-foreground">{c.text}</span>
          </button>
        )
      })}
    </div>
  )
}

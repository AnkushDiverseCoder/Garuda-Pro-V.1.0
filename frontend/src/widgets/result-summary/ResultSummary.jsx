import { CalendarClock, CalendarDays, Layers3, Megaphone } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton } from '@/components/ui'
import { niceDate } from '@/components/common'
import { useResultCalendar } from '@/hooks/useFlows'

/* Four quick numbers + the next big F&O result. */
export function ResultSummary({ onSelect, className }) {
  const { counts, events, state } = useResultCalendar()
  if (!counts) return state === 'loading' ? <Skeleton className={cn('h-36 w-full rounded-3xl', className)} /> : null
  const nextFno = events.find((e) => e.is_result && e.fno)
  const tiles = [
    { icon: CalendarDays, label: 'Results ahead', value: counts.results, hint: 'next 60 days' },
    { icon: CalendarClock, label: 'This week', value: counts.week, hint: counts.today ? `${counts.today} today` : 'none today' },
    { icon: Layers3, label: 'F&O stocks', value: counts.fno, hint: 'options can be traded' },
    { icon: Megaphone, label: 'Other meetings', value: counts.other, hint: 'dividend, bonus, split…' },
  ]
  return (
    <div className={cn('grid gap-3 sm:grid-cols-2 xl:grid-cols-5 lg:gap-4', className)}>
      {tiles.map((t) => (
        <Card key={t.label} className="p-5">
          <p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><t.icon className="size-4" />{t.label}</p>
          <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums">{t.value}</p>
          <p className="text-[11px] text-muted-foreground">{t.hint}</p>
        </Card>
      ))}
      <Card tone="dark" className="p-5 sm:col-span-2 xl:col-span-1">
        <p className="text-xs font-semibold text-white/60">Next F&amp;O result</p>
        {nextFno ? (
          <button type="button" onClick={() => onSelect?.(nextFno.symbol)} className="mt-2 block text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg">
            <p className="text-xl font-semibold">{nextFno.symbol}</p>
            <p className="line-clamp-1 text-xs text-white/60">{nextFno.company}</p>
            <p className="mt-1 text-sm font-semibold text-primary">{niceDate(nextFno.date)} · {nextFno.when}</p>
          </button>
        ) : <p className="mt-2 text-sm text-white/60">None announced yet.</p>}
      </Card>
    </div>
  )
}

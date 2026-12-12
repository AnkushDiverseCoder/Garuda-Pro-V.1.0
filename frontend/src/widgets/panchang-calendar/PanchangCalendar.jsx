import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'
import { MoonPhase } from '@/components/common'

const shift = (ym, k) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + k, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` }
const LEGEND = [
  ['bg-ink text-ink-foreground', 'Amavasya'], ['bg-primary', 'Purnima'], ['bg-sand', 'Ekadashi'], ['bg-warning-soft ring-1 ring-warning', 'Festival'],
  ['bg-coral-soft ring-1 ring-coral', 'Trayodashi'], ['bg-coral', 'Panchak'],
]

/* Month calendar: the sunrise tithi with its Moon for every day, Amavasya /
   Purnima / Ekadashi / Trayodashi / festivals marked, Panchak as a band
   (darker when it runs during market hours), market-shut days dimmed.
   month = /api/panchang/month; onSelect(date); onMonth(ym). */
export function PanchangCalendar({ month, ym, selected, onSelect, onMonth, loading, className }) {
  const days = month?.days || []
  const lead = days.length ? (new Date(`${days[0].date}T00:00`).getDay() + 6) % 7 : 0
  const title = new Date(`${ym}-01T00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
  return (
    <section className={cn('min-w-0 rounded-2xl border border-border/60 bg-card p-4 shadow-soft sm:p-5', className)}>
      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-sand-soft/70 p-2">
        <Button size="icon-sm" variant="outline" onClick={() => onMonth?.(shift(ym, -1))} aria-label="Previous month"><ChevronLeft /></Button>
        <h3 className="min-w-40 text-center text-lg font-bold">{title}</h3>
        <Button size="icon-sm" variant="outline" onClick={() => onMonth?.(shift(ym, 1))} aria-label="Next month"><ChevronRight /></Button>
        <div className="ml-auto flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {LEGEND.map(([c, l]) => <span key={l} className="flex items-center gap-1.5"><i className={cn('size-3 rounded', c)} />{l}</span>)}
          <span className="flex items-center gap-1.5"><i className="size-3 rounded bg-muted" />market shut</span>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted-foreground sm:gap-1.5">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => <span key={d} className={cn('rounded-lg py-1', i > 4 ? 'bg-muted/70' : 'bg-primary-soft/50')}>{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {loading && !days.length && Array.from({ length: 30 }, (_, i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-muted/60 sm:h-24" />)}
        {days.map((d) => {
          const sel = selected === d.date
          const shut = !d.market.open
          return (
            <button key={d.date} type="button" onClick={() => onSelect?.(d.date)}
              title={[d.tithi + ' · ' + d.paksha, d.nakshatra, ...d.festivals, d.panchak ? `${d.panchak.label}${d.panchak.in_market ? ` · market ${d.panchak.window}` : ''}` : '', d.market.why].filter(Boolean).join('\n')}
              className={cn('relative flex h-14 flex-col items-center overflow-hidden rounded-xl border p-1 text-left transition sm:h-24 sm:items-stretch sm:p-1.5',
                shut ? 'bg-muted/60' : d.purnima ? 'bg-primary-soft' : d.ekadashi ? 'bg-sand-soft' : d.trayodashi ? 'bg-coral-soft/60' : d.panchak ? 'bg-coral-soft/30' : d.festivals.length ? 'bg-warning-soft/60' : 'bg-card', d.amavasya && 'bg-ink text-ink-foreground',
                d.today ? 'border-primary ring-2 ring-primary' : 'border-border/60', sel && 'ring-2 ring-ink', 'hover:border-ink/40')}>
              <span className="flex w-full items-center justify-between">
                <span className={cn('text-sm font-bold', shut && !d.amavasya && 'text-muted-foreground')}>{d.day}</span>
                <MoonPhase no={d.tithi_no} size={16} className="hidden sm:block" />
              </span>
              <span className={cn('hidden truncate text-[10px] sm:block', d.amavasya ? 'opacity-80' : 'text-muted-foreground')}>{d.tithi}</span>
              <span className="mt-auto flex w-full flex-wrap gap-0.5">
                {d.purnima && <i className="h-1.5 flex-1 rounded bg-primary" />}
                {d.ekadashi && <i className="h-1.5 flex-1 rounded bg-sand" />}
                {d.trayodashi && <i className="h-1.5 flex-1 rounded bg-coral-soft ring-1 ring-coral" />}
                {d.panchak && <i className={cn('h-1.5 flex-1 rounded', d.panchak.in_market ? 'bg-coral' : 'bg-coral/40')} />}
              </span>
              {d.festivals.length > 0 && <span className={cn('hidden truncate text-[9px] font-bold sm:block', d.amavasya ? 'text-primary' : 'text-foreground')}>{d.festivals[0]}</span>}
            </button>
          )
        })}
      </div>
    </section>
  )
}

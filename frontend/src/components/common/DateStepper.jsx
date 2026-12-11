import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, Input } from '@/components/ui'

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/* Step to the previous / next weekday from an ISO date (holidays are handled
   by the server, which shows the trading day before). */
function stepDay(from, dir) {
  const d = new Date(`${from}T00:00:00`)
  do { d.setDate(d.getDate() + dir) } while (d.getDay() === 0 || d.getDay() === 6)
  return iso(d)
}

/* Pick a day: ‹ [date] › + "Latest". value '' = latest.
   Reusable for any page that shows one day's data. */
export function DateStepper({ value = '', shown = '', onChange, min = '2020-01-01', max, latestLabel = 'Latest', className }) {
  const today = max || iso(new Date())
  const current = value || shown || today
  const canNext = !!value && current < today
  const go = (v) => onChange?.(!v || v >= today ? '' : v < min ? min : v)
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <Button variant="soft" size="icon" aria-label="Previous trading day" onClick={() => go(stepDay(current, -1))} disabled={current <= min}><ChevronLeft /></Button>
      <label className="relative">
        <span className="sr-only">Show the day</span>
        <CalendarDays className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="date" className="h-10 w-[11.5rem] pl-10 pr-3 text-sm font-semibold" min={min} max={today}
          value={current} onChange={(e) => go(e.target.value)} />
      </label>
      <Button variant="soft" size="icon" aria-label="Next trading day" onClick={() => go(stepDay(current, 1))} disabled={!canNext}><ChevronRight /></Button>
      <Button variant={value ? 'ink' : 'soft'} size="sm" onClick={() => go('')} disabled={!value}>{latestLabel}</Button>
    </div>
  )
}

import { useState } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { Popover, PopoverTrigger, PopoverContent } from './popover'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const same = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const key = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

/* Be.run "Your Training Days" calendar (Monday first).
   dark   = charcoal card styling
   done / scheduled = arrays of Dates → yellow / glassy-grey circles
   selected = yellow circle. Today = outlined circle. */
export function Calendar({ selected, onSelect, done = [], scheduled = [], dark = false, initialMonth, className }) {
  const [view, setView] = useState(() => { const d = initialMonth || selected || new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const y = view.getFullYear(), m = view.getMonth()
  const lead = (new Date(y, m, 1).getDay() + 6) % 7
  const total = new Date(y, m + 1, 0).getDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => new Date(y, m, i + 1))]
  const today = new Date()
  const doneSet = new Set(done.map(key)), schedSet = new Set(scheduled.map(key))
  const nav = dark ? 'border-white/15 bg-white/5 text-white hover:bg-white/10' : ''

  return (
    <div className={cn('w-full min-w-[248px] select-none', className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <Button variant="outline" size="icon-sm" className={nav} aria-label="Previous month" onClick={() => setView(new Date(y, m - 1, 1))}><ChevronLeft /></Button>
        <span className="flex items-center gap-1 text-sm font-semibold">{MONTHS[m]} {y}<ChevronDown className="size-3.5 opacity-60" /></span>
        <Button variant="outline" size="icon-sm" className={nav} aria-label="Next month" onClick={() => setView(new Date(y, m + 1, 1))}><ChevronRight /></Button>
      </div>
      <div className="grid grid-cols-7 gap-y-1.5 text-center">
        {DAYS.map((d, i) => <span key={i} className={cn('py-1 text-[11px] font-semibold', dark ? 'text-white/50' : 'text-muted-foreground')}>{d}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={i} />
          const isSel = same(d, selected), isDone = doneSet.has(key(d)), isSched = schedSet.has(key(d)), isToday = same(d, today)
          return (
            <button
              key={i}
              onClick={() => onSelect?.(d)}
              aria-pressed={isSel}
              className={cn('mx-auto flex size-9 items-center justify-center rounded-full text-xs font-semibold transition-all',
                dark ? 'text-white/85 hover:bg-white/10' : 'hover:bg-muted',
                isSched && (dark ? 'bg-hero-muted shadow-knob' : 'bg-sand-soft'),
                isToday && !isSel && !isDone && (dark ? 'ring-1 ring-white/40' : 'ring-1 ring-foreground/40'),
                (isDone || isSel) && 'bg-primary text-primary-foreground shadow-glow hover:bg-primary')}
            >
              {d.getDate()}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* Legend row under the dark calendar */
export function CalendarLegend({ dark, className }) {
  const c = dark ? 'text-white/70' : 'text-muted-foreground'
  return (
    <div className={cn('flex flex-wrap gap-4 text-[11px] font-medium', c, className)}>
      <span className="flex items-center gap-1.5"><span className={cn('size-2.5 rounded-full ring-1', dark ? 'ring-white/50' : 'ring-foreground/40')} />Today</span>
      <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-primary" />Done</span>
      <span className="flex items-center gap-1.5"><span className={cn('size-2.5 rounded-full', dark ? 'bg-hero-muted ring-1 ring-white/20' : 'bg-sand')} />Scheduled</span>
    </div>
  )
}

export function formatDate(d) {
  return d ? d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : ''
}

export function DatePicker({ value, onChange, placeholder = 'Pick a date', className }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn('w-full justify-start font-medium', !value && 'text-muted-foreground', className)}>
          <CalendarDays />{value ? formatDate(value) : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-4">
        <Calendar selected={value} onSelect={(d) => { onChange?.(d); setOpen(false) }} />
      </PopoverContent>
    </Popover>
  )
}

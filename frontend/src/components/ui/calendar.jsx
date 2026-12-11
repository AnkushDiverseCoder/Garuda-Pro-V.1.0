import { useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { Popover, PopoverTrigger, PopoverContent } from './popover'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const same = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

/* Month calendar: Monday-first, selected day = green circle (as in the sheet). */
export function Calendar({ selected, onSelect, className }) {
  const [view, setView] = useState(() => { const d = selected || new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const y = view.getFullYear(), m = view.getMonth()
  const lead = (new Date(y, m, 1).getDay() + 6) % 7
  const total = new Date(y, m + 1, 0).getDate()
  const cells = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => new Date(y, m, i + 1))]
  const today = new Date()

  return (
    <div className={cn('w-[260px] select-none', className)}>
      <div className="mb-2 flex items-center justify-between">
        <Button variant="outline" size="icon-sm" aria-label="Previous month" onClick={() => setView(new Date(y, m - 1, 1))}><ArrowLeft /></Button>
        <span className="text-sm font-bold">{MONTHS[m]}, {y}</span>
        <Button variant="outline" size="icon-sm" aria-label="Next month" onClick={() => setView(new Date(y, m + 1, 1))}><ArrowRight /></Button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {DAYS.map((d) => <span key={d} className="py-1 text-[11px] font-semibold text-muted-foreground">{d}</span>)}
        {cells.map((d, i) => d ? (
          <button
            key={i}
            onClick={() => onSelect?.(d)}
            className={cn('mx-auto flex size-8 items-center justify-center rounded-full text-xs font-medium transition-colors hover:bg-muted',
              same(d, today) && 'font-bold text-primary',
              same(d, selected) && 'bg-success text-white hover:bg-success')}
          >
            {d.getDate()}
          </button>
        ) : <span key={i} />)}
      </div>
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
      <PopoverContent className="w-auto">
        <Calendar selected={value} onSelect={(d) => { onChange?.(d); setOpen(false) }} />
      </PopoverContent>
    </Popover>
  )
}

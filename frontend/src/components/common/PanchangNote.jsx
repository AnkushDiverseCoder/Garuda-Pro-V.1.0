import { Link } from 'react-router-dom'
import { MoonStar } from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePanchangBrief } from '@/hooks/usePanchang'

/* A one-line Panchang note for trading pages (scanners): shown only while
   Panchak, Amavasya or Trayodashi is running, or when the next one starts
   today. Carries the owner's own NIFTY study as a plain fact. */
export function PanchangNote({ className }) {
  const { data: b } = usePanchangBrief()
  if (!b || b.error) return null
  const run = b.now?.[0]
  const startsToday = b.next && b.next.start_iso?.slice(0, 10) === b.date
  if (!run && !startsToday) return null
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-coral/40 bg-coral-soft px-4 py-2.5 text-sm', className)}>
      <MoonStar className="size-4 shrink-0" />
      {run
        ? <span><b>{run.label}</b> is running now{run.remaining ? ` — ${run.remaining} left` : ''}.</span>
        : <span><b>{b.next.label}</b> starts today at {b.next.starts.slice(-5)}.</span>}
      {run?.study && <span className="text-muted-foreground">{run.study.text}</span>}
      <Link to="/app/panchang" className="ml-auto text-xs font-semibold underline decoration-primary decoration-2 underline-offset-4">Panchang</Link>
    </div>
  )
}

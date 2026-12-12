import { CalendarClock, LineChart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MoonPhase } from '@/components/common'

const NAME = { panchak: 'Panchak', amavasya: 'Amavasya', trayodashi: 'Trayodashi' }
const MOON = { panchak: 22, amavasya: 30, trayodashi: 13 }
const TINT = { panchak: 'border-coral/30 bg-coral-soft/50', amavasya: 'border-sand bg-sand-soft/70', trayodashi: 'border-primary/30 bg-primary-soft/60' }

function Days({ card }) {
  const days = (card?.days || []).filter((x) => x.status !== 'closed' || x.holiday)
  if (!days.length) return null
  return (
    <div className="mt-2 space-y-1">
      {days.map((x) => (
        <div key={x.date} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
          <span className="w-20 shrink-0 font-semibold">{x.day}</span>
          <span className={cn('shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 font-semibold', x.status === 'full' || x.status === 'partial' ? 'bg-ink text-ink-foreground' : 'bg-muted text-muted-foreground')}>
            {x.status === 'full' ? 'whole session' : x.status === 'partial' ? `market ${x.window}` : x.status === 'closed' ? 'market shut' : 'outside market'}
          </span>
          {x.mark && <span className="truncate text-muted-foreground">{x.mark}</span>}
        </div>
      ))}
    </div>
  )
}

/* One special period (Panchak / Amavasya / Trayodashi): running now with
   time left, or the next one with a countdown; which market days it touches;
   and the owner's NIFTY study for it. `data` = /api/panchang/spotlight. */
export function PanchangNow({ kind, data, onOpen, className }) {
  const c = data?.current, n = data?.next, s = data?.study
  const card = c || n
  return (
    <section className={cn('flex min-w-0 flex-col rounded-2xl border p-4 shadow-soft sm:p-5', c ? 'border-coral bg-coral-soft ring-2 ring-coral/40' : TINT[kind], className)}>
      <div className="flex items-center gap-3">
        <MoonPhase no={MOON[kind]} size={34} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{NAME[kind]}</p>
          <p className="truncate font-bold">{card ? card.label : '—'}</p>
        </div>
        <span className={cn('rounded-full px-3 py-1 text-xs font-bold', c ? 'bg-coral text-white' : 'bg-primary-soft')}>{c ? 'Running now' : 'Next'}</span>
      </div>
      {!data ? <p className="mt-3 text-sm text-muted-foreground">Working it out…</p> : card && (
        <>
          <p className="mt-3 text-2xl font-bold tabular-nums">{c ? `${c.remaining} left` : `in ${n.starts_in}`}</p>
          <p className="text-xs text-muted-foreground">{card.starts} → {card.ends} · {card.length}</p>
          <Days card={card} />
        </>
      )}
      {s && (
        <p className="mt-3 flex gap-2 rounded-xl bg-card/80 px-3 py-2 text-xs">
          <LineChart className="mt-0.5 size-3.5 shrink-0" /><span><b>Your Nifty study:</b> {s.text}</span>
        </p>
      )}
      {onOpen && <button type="button" onClick={onOpen} className="mt-3 flex items-center gap-1.5 self-start text-xs font-semibold underline decoration-primary decoration-2 underline-offset-4"><CalendarClock className="size-3.5" />All {NAME[kind]} dates this year</button>}
    </section>
  )
}

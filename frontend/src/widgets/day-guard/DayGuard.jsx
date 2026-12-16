import { CalendarCheck, Hand, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'
import { inr, plTone } from '@/lib/journal'

/* Today against my daily rules (max trades a day, stop after N losing
   trades, max loss a day). `today` = /api/journal → today. onSetRules opens
   the settings. Shows nothing without data. */
export function DayGuard({ today: d, onSetRules, className }) {
  if (!d) return null
  if (!d.on) {
    return (
      <div className={cn('flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-border bg-card px-4 py-2.5 text-sm', className)}>
        <CalendarCheck className="size-4 text-muted-foreground" />
        <span className="min-w-0 flex-1 basis-60 text-muted-foreground">No daily rules yet — for example "max 3 trades a day" or "stop after 2 losses".</span>
        {onSetRules && <Button size="sm" variant="outline" onClick={onSetRules}><ShieldCheck />Set daily rules</Button>}
      </div>
    )
  }
  const r = d.rules
  const near = !d.stop && ((r.max_trades && d.trades === r.max_trades - 1) || (r.max_losses && d.losses === r.max_losses - 1)
    || (r.max_day_loss && d.pl <= -0.75 * r.max_day_loss))
  const tiles = [
    r.max_trades && ['Trades today', `${d.trades} / ${r.max_trades}`, d.trades >= r.max_trades],
    r.max_losses && ['Losing trades', `${d.losses} / ${r.max_losses}`, d.losses >= r.max_losses],
    r.max_day_loss && ['Booked today', <span key="pl" className={plTone(d.pl)}>{inr(d.pl, { sign: true })}<span className="text-muted-foreground"> / −{inr(r.max_day_loss)}</span></span>, d.pl <= -r.max_day_loss],
  ].filter(Boolean)
  return (
    <div className={cn('flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border px-4 py-3 text-sm',
      d.stop ? 'border-danger/40 bg-danger-soft' : near ? 'border-primary/50 bg-primary-soft' : 'border-border/60 bg-card', className)}>
      <p className="flex min-w-0 flex-1 basis-60 items-center gap-2 font-semibold">
        {d.stop ? <Hand className="size-4 text-danger" /> : <CalendarCheck className="size-4" />}
        {d.stop ? <span><span className="text-danger">Stop for today.</span> <span className="font-normal">Your rule reached: {d.reached.join(' · ')}.</span></span>
          : near ? 'Careful — one more and your daily rule is reached.' : 'Today is within your daily rules.'}
      </p>
      {tiles.map(([k, v, hit]) => (
        <div key={k} className="text-right">
          <p className="text-[11px] text-muted-foreground">{k}</p>
          <p className={cn('font-bold tabular-nums', hit && 'text-danger')}>{v}</p>
        </div>
      ))}
      {d.open > 0 && <span className="text-[11px] text-muted-foreground">{d.open} still open</span>}
      {onSetRules && <Button size="sm" variant="ghost" className="h-8" onClick={onSetRules}>Change rules</Button>}
    </div>
  )
}

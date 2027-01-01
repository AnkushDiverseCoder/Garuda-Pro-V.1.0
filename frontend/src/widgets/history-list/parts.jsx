import { CalendarDays, CheckCircle2, Clock3, Hourglass, Target, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

/* Pieces shared by the Scan History screen and its PDF. */
export const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
export const rupees = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}₹${Math.abs(Math.round(v)).toLocaleString('en-IN')}`
export const isTrade = (d) => !!d && !d.includes('NO TRADE')

/* what happened to a scan: won / lost / waiting / none */
export function outcome(r) {
  const m = r.meta || {}
  const x = m.result
  if (x?.status === 'win' || x?.status === 'loss') return { k: x.status, pnl: x.pnl_inr, how: x.how, plain: x.plain }
  if (x) return { k: 'none', label: x.status === 'no-trade' ? 'No trade' : x.status === 'flat' ? 'Flat' : 'Not checked', how: x.how }
  return isTrade(String(m.decision || '')) ? { k: 'wait' } : { k: 'none', label: '—' }
}

export function Tile({ icon, label, value, note, tone }) {
  return (
    <div className={cn('min-w-0 rounded-2xl px-4 py-3', tone)}>
      <p className="flex items-center gap-1.5 truncate text-[11px] font-semibold uppercase tracking-wide text-foreground/70 [&_svg]:size-3.5">{icon}{label}</p>
      <p className="mt-0.5 truncate text-2xl font-bold tabular-nums">{value}</p>
      {note && <p className="truncate text-xs text-foreground/70">{note}</p>}
    </div>
  )
}

/* The six boxes at the top: counts and result of the scans shown. */
export function SummaryTiles({ count, month, sum, className }) {
  return (
    <div className={cn('grid gap-3', className)}>
      <Tile icon={<CalendarDays />} label="Reports" value={count} note={month ? monthName(month) : 'every month'} tone="bg-sand-soft" />
      <Tile icon={<Target />} label="Trade calls" value={sum.trades} note={`${sum.none} said no trade`} tone="bg-primary-soft" />
      <Tile icon={<CheckCircle2 />} label="Won" value={sum.win} note="target or exit in profit" tone="bg-success-soft" />
      <Tile icon={<XCircle />} label="Lost" value={sum.loss} note="stop loss or exit in loss" tone="bg-danger-soft" />
      <Tile icon={<Hourglass />} label="Hit ratio" value={sum.hit != null ? `${sum.hit}%` : '—'} note={sum.wait ? `${sum.wait} waiting for 15:45 check` : 'of checked trade calls'} tone="bg-coral-soft" />
      <Tile icon={<Clock3 />} label="Net result" value={sum.win + sum.loss ? rupees(sum.pnl) : '—'} note="per the evening check" tone={sum.pnl > 0 ? 'bg-success-soft' : sum.pnl < 0 ? 'bg-danger-soft' : 'bg-muted'} />
    </div>
  )
}

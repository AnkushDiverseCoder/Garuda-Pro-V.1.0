import { cn } from '@/lib/utils'
import { compactInr, inr, plTone } from '@/lib/journal'

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const R = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v}R`)

/* Day-by-day P&L calendar for one month (YYYY-MM). */
function MonthCalendar({ month, days }) {
  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const n = new Date(y, m, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  const by = Object.fromEntries((days || []).map((d) => [d.date, d]))
  const cells = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)]
  return (
    <div className="grid grid-cols-7 gap-1 text-[10px]">
      {WD.map((w) => <p key={w} className="text-center font-semibold text-muted-foreground">{w}</p>)}
      {cells.map((d, i) => {
        if (!d) return <div key={`b${i}`} />
        const key = `${month}-${String(d).padStart(2, '0')}`
        const x = by[key]
        return (
          <div key={key} className={cn('min-h-11 rounded-md border px-1 py-0.5', !x ? 'border-border/50' : x.pl > 0 ? 'border-success/40 bg-success-soft' : x.pl < 0 ? 'border-danger/40 bg-danger-soft' : 'border-border bg-muted/50')}>
            <p className="text-muted-foreground">{d}</p>
            {x && <p className={cn('font-bold tabular-nums', plTone(x.pl))}>{compactInr(x.pl)}</p>}
            {x && <p className="text-muted-foreground">{x.trades} tr</p>}
          </div>
        )
      })}
    </div>
  )
}

/* The one-page monthly report (printed by "Monthly PDF"): the month's
   numbers, a day-by-day calendar, best / worst, what mistakes cost, daily
   rules, money left on the table, plan kept and the lessons written.
   `month` = YYYY-MM (no calendar for "All time"). */
export function JournalMonthReport({ stats: s, period, name, month, lessons = [], className }) {
  if (!s) return null
  const tiles = [
    ['Net P&L', <span key="n" className={plTone(s.net_pl)}>{inr(s.net_pl, { sign: true })}</span>, `after ${inr(s.charges)} charges`],
    ['Trades', s.closed, `${s.wins} won · ${s.losses} lost${s.open ? ` · ${s.open} open` : ''}`],
    ['Win rate', `${s.win_rate}%`, s.profit_factor != null ? `profit factor ${s.profit_factor}` : 'profit factor —'],
    ['R', R(s.total_r), `average ${R(s.avg_r)} per trade`],
    ['Max drawdown', inr(-s.max_drawdown), `worst streak ${s.worst_streak || 0} losses`],
    ['Mistakes cost', inr(-s.mistakes_cost), s.mistakes?.[0] ? `costliest: ${s.mistakes[0].name}` : 'no mistake tagged'],
  ]
  const rows = [
    ['Best day / worst day', (() => { const ds = s.days || []; if (!ds.length) return '—'; const b = ds.reduce((a, x) => (x.pl > a.pl ? x : a)); const w = ds.reduce((a, x) => (x.pl < a.pl ? x : a)); return `${b.date.slice(8)} ${compactInr(b.pl)} / ${w.date.slice(8)} ${compactInr(w.pl)}` })()],
    ['Best trade / worst trade', s.best != null ? `${compactInr(s.best)} / ${compactInr(s.worst)}` : '—'],
    ['Daily rules', s.guard?.on ? `${s.guard.days_broken} of ${s.guard.days_traded} days broken · ${s.guard.after_trades} trades after the limit (${compactInr(s.guard.after_pl)})` : 'not set'],
    ['Money left on the table', s.table?.measured ? `${inr(s.table.left)} on ${s.table.left_trades} trades · saved ${inr(s.table.saved)}` : 'not measured'],
    ['Planned vs actual', s.plan?.trades ? `planned ${R(s.plan.avg_planned)} · got ${R(s.plan.avg_actual)} · ${s.plan.captured_pct ?? '—'}% of plan kept` : 'no trade with a stop loss and a target'],
    ['Scan vs own', (s.by_scan || []).map((x) => `${x.name} ${compactInr(x.net_pl)} (${x.trades})`).join(' · ') || '—'],
  ]
  return (
    <div className={cn('space-y-3 rounded-2xl border border-border/60 bg-card p-5 text-sm', className)}>
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-border pb-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Garuda Pro · Trade Journal · Monthly report</p>
          <p className="text-xl font-bold">{period}{name ? ` — ${name}` : ''}</p>
        </div>
        <p className="text-[11px] text-muted-foreground">P&L after charges · R = result ÷ risk</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {tiles.map(([k, v, note]) => (
          <div key={k} className="avoid-break rounded-xl border border-border/60 px-3 py-2">
            <p className="text-[10px] text-muted-foreground">{k}</p>
            <p className="text-lg font-bold tabular-nums">{v}</p>
            <p className="text-[10px] text-muted-foreground">{note}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-5 gap-3">
        <div className="col-span-3">
          {month ? <MonthCalendar month={month} days={s.days} /> : (
            <div className="space-y-1 text-xs">{(s.by_month || []).map((x) => (
              <div key={x.name} className="flex justify-between border-b border-border/50"><span>{x.name}</span><b className={plTone(x.net_pl)}>{compactInr(x.net_pl)}</b></div>
            ))}</div>
          )}
        </div>
        <div className="col-span-2 space-y-1.5 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">What the mistakes cost</p>
          {(s.mistakes || []).slice(0, 5).map((x) => (
            <div key={x.name} className="flex justify-between gap-2"><span>{x.name} <span className="text-muted-foreground">×{x.trades}</span></span><b className="text-danger">{inr(-x.lost)}</b></div>
          ))}
          {!s.mistakes?.length && <p className="text-muted-foreground">No mistakes tagged.</p>}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 border-b border-border/50 py-0.5"><span className="text-muted-foreground">{k}</span><span className="text-right font-semibold">{v}</span></div>
        ))}
      </div>
      <div className="text-xs">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Lessons I wrote this month</p>
        {lessons.length ? (
          <ul className="mt-1 grid grid-cols-2 gap-x-6 gap-y-0.5">
            {lessons.slice(0, 10).map((l) => <li key={l.day}><b>{l.day.slice(8)}</b> · {l.lesson}</li>)}
          </ul>
        ) : <p className="text-muted-foreground">No lessons written — add them in the Review tab's daily notes.</p>}
      </div>
    </div>
  )
}

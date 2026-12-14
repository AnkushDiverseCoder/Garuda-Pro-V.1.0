import { useMemo, useState } from 'react'
import { Activity, CalendarDays, Flame, ShieldAlert, Target, TrendingDown, TrendingUp, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MoveChip } from '@/components/ui'
import { compactInr, holdText, inr, num, plTone } from '@/lib/journal'

function Panel({ title, icon, aside, children, className }) {
  return (
    <section className={cn('rounded-2xl border border-border/60 bg-card p-4 shadow-soft sm:p-5', className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground [&_svg]:size-4">{icon}{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

/* Win-rate ring for the hero. */
function Ring({ pct }) {
  const r = 34, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct || 0))
  return (
    <svg viewBox="0 0 84 84" className="size-24 shrink-0" role="img" aria-label={`Win rate ${v}%`}>
      <circle cx="42" cy="42" r={r} fill="none" strokeWidth="9" className="stroke-white/15" />
      <circle cx="42" cy="42" r={r} fill="none" strokeWidth="9" strokeLinecap="round" className="stroke-primary"
        strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 42 42)" />
      <text x="42" y="41" textAnchor="middle" className="fill-current text-[17px] font-bold">{Math.round(v)}%</text>
      <text x="42" y="55" textAnchor="middle" className="fill-current text-[8px] opacity-70">win rate</text>
    </svg>
  )
}

/* Equity curve: cumulative net P&L after every closed trade. */
function Curve({ pts }) {
  const [hover, setHover] = useState(null)
  if (!pts?.length) return <p className="py-10 text-center text-sm text-muted-foreground">Close a trade to start the equity curve.</p>
  const W = 720, H = 220, P = { l: 56, r: 12, t: 12, b: 24 }
  const vals = [0, ...pts.map((p) => p.cum)]
  const lo = Math.min(...vals), hi = Math.max(...vals)
  const x = (i) => P.l + (i / Math.max(1, pts.length)) * (W - P.l - P.r)
  const y = (v) => P.t + (1 - (v - lo) / ((hi - lo) || 1)) * (H - P.t - P.b)
  const line = [`M${x(0)},${y(0)}`, ...pts.map((p, i) => `L${x(i + 1).toFixed(1)},${y(p.cum).toFixed(1)}`)].join(' ')
  const area = `${line} L${x(pts.length)},${y(Math.max(lo, 0) === lo ? lo : 0)} L${x(0)},${y(Math.max(lo, 0) === lo ? lo : 0)} Z`
  const last = pts[pts.length - 1].cum
  const h = hover != null ? pts[hover] : null
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" onMouseLeave={() => setHover(null)} role="img" aria-label="Equity curve">
        <defs>
          <linearGradient id="jcurve" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={last >= 0 ? 'hsl(var(--success))' : 'hsl(var(--danger))'} stopOpacity="0.28" />
            <stop offset="100%" stopColor={last >= 0 ? 'hsl(var(--success))' : 'hsl(var(--danger))'} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[hi, (hi + lo) / 2, lo].map((v, i) => (
          <g key={i}>
            <line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} className="stroke-border" strokeDasharray="3 4" />
            <text x={P.l - 8} y={y(v) + 3} textAnchor="end" className="fill-muted-foreground text-[10px]">{compactInr(v)}</text>
          </g>
        ))}
        {lo < 0 && hi > 0 && <line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} className="stroke-foreground/40" />}
        <path d={area} fill="url(#jcurve)" />
        <path d={line} fill="none" strokeWidth="2.5" className={last >= 0 ? 'stroke-success' : 'stroke-danger'} strokeLinejoin="round" />
        {pts.map((p, i) => (
          <rect key={i} x={x(i + 0.5)} y={P.t} width={Math.max(2, (W - P.l - P.r) / pts.length)} height={H - P.t - P.b} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
        {h && <circle cx={x(hover + 1)} cy={y(h.cum)} r="5" className={cn('stroke-card', h.pl >= 0 ? 'fill-success' : 'fill-danger')} strokeWidth="2" />}
        <text x={P.l} y={H - 6} className="fill-muted-foreground text-[10px]">{pts[0].date}</text>
        <text x={W - P.r} y={H - 6} textAnchor="end" className="fill-muted-foreground text-[10px]">{pts[pts.length - 1].date}</text>
      </svg>
      {h && (
        <div className="pointer-events-none absolute right-2 top-2 rounded-xl bg-ink px-3 py-1.5 text-xs text-ink-foreground shadow-lift">
          Trade #{h.id} · {h.date} · <MoveChip value={h.pl} className="text-xs">{inr(Math.abs(h.pl))}</MoveChip> · total {inr(h.cum, { sign: true })}
        </div>
      )}
    </div>
  )
}

/* Scan trades vs my own trades, side by side (owner, 14 Dec 2026): the two are
   kept apart so the team sees which one actually makes money. */
function ScanVsOwn({ data }) {
  const box = (title, note, x) => (
    <div className="min-w-0 rounded-2xl border border-border/60 bg-card p-4 shadow-soft">
      <p className="text-sm font-semibold">{title}</p>
      <p className="text-[11px] text-muted-foreground">{note}</p>
      {x.trades ? (
        <div className="mt-2 flex flex-wrap items-end gap-x-5 gap-y-1">
          <p className={cn('text-2xl font-bold tabular-nums', plTone(x.net_pl))}>{inr(x.net_pl, { sign: true })}</p>
          <p className="text-xs text-muted-foreground"><b className="text-foreground">{x.win_rate}%</b> win · {x.trades} closed trade{x.trades === 1 ? '' : 's'}</p>
        </div>
      ) : <p className="mt-2 text-sm text-muted-foreground">No closed trades yet.</p>}
    </div>
  )
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:gap-5 print:grid-cols-2">
      {box('Scan trades', 'Taken from a team scan report', data.scan)}
      {box('My own trades', 'Taken from your own analysis', data.own)}
    </div>
  )
}

/* Daily P&L calendar: one month grid per month that has trades (latest first). */
function PnlCalendar({ days }) {
  const months = useMemo(() => {
    const by = {}
    for (const d of days || []) (by[d.date.slice(0, 7)] ||= []).push(d)
    return Object.keys(by).sort().reverse().slice(0, 3).map((ym) => ({ ym, map: Object.fromEntries(by[ym].map((d) => [d.date, d])) }))
  }, [days])
  if (!months.length) return <p className="py-6 text-center text-sm text-muted-foreground">No closed trades in this period.</p>
  const max = Math.max(1, ...(days || []).map((d) => Math.abs(d.pl)))
  return (
    <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3 print:grid-cols-3">
      {months.map(({ ym, map }) => {
        const [yy, mm] = ym.split('-').map(Number)
        const first = (new Date(yy, mm - 1, 1).getDay() + 6) % 7
        const n = new Date(yy, mm, 0).getDate()
        const tot = Object.values(map).reduce((a, d) => a + d.pl, 0)
        return (
          <div key={ym}>
            <div className="mb-2 flex items-baseline justify-between">
              <p className="text-sm font-semibold">{new Date(yy, mm - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
              <p className={cn('text-sm font-bold tabular-nums', plTone(tot))}>{inr(tot, { sign: true })}</p>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-muted-foreground">
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}
              {Array.from({ length: first }, (_, i) => <span key={`b${i}`} />)}
              {Array.from({ length: n }, (_, i) => {
                const iso = `${ym}-${String(i + 1).padStart(2, '0')}`
                const d = map[iso]
                const a = d ? 0.18 + 0.72 * (Math.abs(d.pl) / max) : 0
                return (
                  <div key={iso} title={d ? `${iso}: ${inr(d.pl, { sign: true })} · ${d.trades} trade${d.trades > 1 ? 's' : ''}` : iso}
                    className={cn('flex aspect-square flex-col items-center justify-center rounded-lg text-[11px] font-semibold', !d && 'bg-muted/50 text-muted-foreground/60')}
                    style={d ? { background: `hsl(var(--${d.pl >= 0 ? 'success' : 'danger'}) / ${a.toFixed(2)})`, color: a > 0.55 ? 'white' : undefined } : undefined}>
                    {i + 1}
                    {d && <span className="hidden text-[8px] font-medium leading-none sm:block">{compactInr(d.pl).replace('₹', '')}</span>}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* Trade Journal overview: dark hero (net P&L, win-rate ring, key numbers),
   equity curve and daily P&L calendar. `stats` = /api/journal stats. */
export function JournalOverview({ stats: s, period, name, className, compare = false }) {
  if (!s) return null
  const tiles = [
    ['Closed trades', num(s.closed, 0), `${s.wins} won · ${s.losses} lost${s.open ? ` · ${s.open} open` : ''}`, <Activity key="a" />],
    ['Profit factor', s.profit_factor ?? '—', s.profit_factor == null ? 'no losses yet' : s.profit_factor >= 1.5 ? 'healthy' : s.profit_factor >= 1 ? 'thin edge' : 'losing edge', <Trophy key="t" />],
    ['Expectancy', inr(s.expectancy, { sign: true }), 'per closed trade', <Target key="g" />],
    ['Average win / loss', `${compactInr(s.avg_win)} / ${compactInr(s.avg_loss)}`, s.win_loss_ratio ? `win ${s.win_loss_ratio}× the loss` : '—', <TrendingUp key="w" />],
    ['Max drawdown', inr(-s.max_drawdown), 'biggest fall from a peak', <TrendingDown key="d" />],
    ['Average R', s.avg_r != null ? `${s.avg_r > 0 ? '+' : ''}${s.avg_r}R` : '—', s.r_trades ? `${s.r_trades} trades with a stop · total ${s.total_r > 0 ? '+' : ''}${s.total_r}R` : 'add stop losses to see R', <ShieldAlert key="r" />],
    ['Streaks', `${s.best_streak}W / ${s.worst_streak}L`, s.current_streak ? `now ${Math.abs(s.current_streak)} ${s.current_streak > 0 ? 'win' : 'loss'}${Math.abs(s.current_streak) > 1 ? 's' : ''} in a row` : 'best / worst run', <Flame key="f" />],
    ['Charges paid', inr(s.charges), s.avg_hold_min != null ? `avg hold ${holdText(s.avg_hold_min)}` : 'brokerage, STT, GST…', <CalendarDays key="c" />],
  ]
  return (
    <div className={cn('space-y-4 lg:space-y-5', className)}>
      <section className="rounded-2xl bg-hero p-5 text-hero-foreground shadow-lift sm:p-6">
        <div className="flex flex-wrap items-center gap-5">
          <div className="min-w-0 flex-1 basis-72">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">Garuda Pro · Trade Journal{name ? ` · ${name}` : ''}</p>
            <p className="mt-1 text-sm opacity-80">{period} · net P&L after charges</p>
            <p className="mt-1 flex flex-wrap items-center gap-3 text-4xl font-bold tracking-tight tabular-nums sm:text-5xl">{inr(s.net_pl, { sign: true })}
              {s.net_pl !== 0 && <span className={cn('rounded-full px-3 py-1 text-sm font-bold text-white', s.net_pl > 0 ? 'bg-success' : 'bg-danger')}>{s.net_pl > 0 ? '▲ Profit' : '▼ Loss'}</span>}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-success px-3 py-1 font-semibold text-white">Gross profit {compactInr(s.gross_profit)}</span>
              <span className="rounded-full bg-danger px-3 py-1 font-semibold text-white">Gross loss {compactInr(-s.gross_loss)}</span>
              {s.best != null && <span className="rounded-full bg-white/10 px-3 py-1">Best {inr(s.best, { sign: true })} · Worst {inr(s.worst, { sign: true })}</span>}
            </div>
          </div>
          <Ring pct={s.win_rate} />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 2xl:grid-cols-8 print:grid-cols-4">
          {tiles.map(([k, v, note, icon]) => (
            <div key={k} className="min-w-0 rounded-xl bg-white/10 px-3 py-2.5">
              <p className="flex items-center gap-1.5 truncate text-[11px] opacity-80 [&_svg]:size-3.5 [&_svg]:text-primary">{icon}{k}</p>
              <p className="truncate text-lg font-bold tabular-nums">{v}</p>
              <p className="truncate text-[11px] opacity-80">{note}</p>
            </div>
          ))}
        </div>
      </section>
      {compare && s.scan_vs_own && <ScanVsOwn data={s.scan_vs_own} />}
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5 print:grid-cols-1">
        <Panel title="Equity curve" icon={<TrendingUp />} className="lg:col-span-7 2xl:col-span-8"
          aside={<span className={cn('text-sm font-bold tabular-nums', plTone(s.net_pl))}>{inr(s.net_pl, { sign: true })}</span>}>
          <Curve pts={s.curve} />
        </Panel>
        <Panel title="By month" icon={<CalendarDays />} className="lg:col-span-5 2xl:col-span-4">
          {!s.by_month?.length ? <p className="py-6 text-center text-sm text-muted-foreground">No closed trades yet.</p> : (
            <div className="space-y-1.5">
              {s.by_month.slice(-8).reverse().map((m) => {
                const max = Math.max(1, ...s.by_month.map((x) => Math.abs(x.net_pl)))
                return (
                  <div key={m.name} className="grid grid-cols-[72px_1fr_auto] items-center gap-2 text-xs">
                    <span className="text-muted-foreground">{new Date(`${m.name}-01T00:00`).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })}</span>
                    <div className="h-5 rounded-md bg-muted/60"><div className={cn('h-5 rounded-md', m.net_pl >= 0 ? 'bg-success/70' : 'bg-danger/70')} style={{ width: `${(Math.abs(m.net_pl) / max) * 100}%` }} /></div>
                    <span className={cn('w-40 whitespace-nowrap text-right font-semibold tabular-nums', plTone(m.net_pl))}>{inr(m.net_pl, { sign: true })}<span className="ml-1 font-normal text-muted-foreground">· {m.win_rate}%</span></span>
                  </div>
                )
              })}
            </div>
          )}
        </Panel>
      </div>
      <Panel title="Daily P&L calendar" icon={<CalendarDays />} aside={<span className="text-[11px] text-muted-foreground">darker = bigger day · by exit date</span>}>
        <PnlCalendar days={s.days} />
      </Panel>
    </div>
  )
}

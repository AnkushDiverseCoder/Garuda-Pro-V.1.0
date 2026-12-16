import { AlarmClock, Brain, CalendarCheck, CalendarRange, Coins, Goal, Crosshair, HeartPulse, Layers, Radar, ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { compactInr, inr, plTone, when } from '@/lib/journal'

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

const Empty = ({ children }) => <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>

/* Horizontal P&L bars for a group list [{name, trades, win_rate, net_pl}]. */
function Bars({ rows, empty = 'Not enough closed trades yet.' }) {
  if (!rows?.length) return <Empty>{empty}</Empty>
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.net_pl)))
  return (
    <div className="space-y-1.5">
      {rows.map((r) => (
        <div key={r.name} className="grid grid-cols-[minmax(84px,auto)_1fr_auto] items-center gap-2 text-xs">
          <span className="truncate font-medium">{r.name}</span>
          <div className="relative h-6 rounded-md bg-muted/60">
            <div className={cn('absolute inset-y-0 left-0 rounded-md', r.net_pl >= 0 ? 'bg-success/70' : 'bg-danger/70')} style={{ width: `${(Math.abs(r.net_pl) / max) * 100}%` }} />
            <span className="relative px-2 text-[10px] leading-6 text-foreground/80">{r.trades} · {r.win_rate}% won</span>
          </div>
          <span className={cn('w-20 text-right font-semibold tabular-nums', plTone(r.net_pl))}>{compactInr(r.net_pl)}</span>
        </div>
      ))}
    </div>
  )
}

/* Columns per weekday / hour. */
function Columns({ rows, empty }) {
  if (!rows?.length) return <Empty>{empty}</Empty>
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.net_pl)))
  return (
    <div className="flex h-44 items-stretch gap-2">
      {rows.map((r) => {
        const h = (Math.abs(r.net_pl) / max) * 50
        return (
          <div key={r.name} className="flex min-w-0 flex-1 flex-col items-center text-[10px]" title={`${r.name}: ${inr(r.net_pl, { sign: true })} · ${r.trades} trades · ${r.win_rate}% won`}>
            <div className="relative w-full flex-1">
              <div className="absolute inset-x-0 top-1/2 border-t border-border" />
              <div className={cn('absolute inset-x-1 rounded', r.net_pl >= 0 ? 'bg-success/75' : 'bg-danger/75')}
                style={r.net_pl >= 0 ? { bottom: '50%', height: `${h}%` } : { top: '50%', height: `${h}%` }} />
            </div>
            <span className={cn('mt-1 font-semibold tabular-nums', plTone(r.net_pl))}>{compactInr(r.net_pl).replace('₹', '')}</span>
            <span className="text-muted-foreground">{r.name}</span>
          </div>
        )
      })}
    </div>
  )
}

/* Money left on the table: closed intraday trades measured on Zerodha
   5-minute prices (best while held, and what holding on would have made). */
function TablePanel({ x }) {
  if (!x) return null
  const tiles = [
    ['Left on the table', x.left ? inr(-x.left) : inr(0), `${x.left_trades} trade${x.left_trades === 1 ? '' : 's'} closed too soon`, x.left ? 'text-danger' : ''],
    ['Saved by exiting', inr(x.saved), `${x.saved_trades} trade${x.saved_trades === 1 ? '' : 's'} where holding was worse`, x.saved ? 'text-success' : ''],
    ['Best possible vs you made', `${compactInr(x.best_total)} / ${compactInr(x.made_total)}`, 'best price while held, against your exits', ''],
    ['Tagged "Exited early"', x.early_trades ? inr(-x.early_left, { sign: true }) : '—', x.early_trades ? `${x.early_trades} trade${x.early_trades === 1 ? '' : 's'} — what holding on would have added` : 'no trade tagged', x.early_left > 0 ? 'text-danger' : x.early_left < 0 ? 'text-success' : ''],
  ]
  return (
    <Panel title="Money left on the table" icon={<Coins />}
      aside={<span className="text-xs text-muted-foreground">{x.measured} intraday trade{x.measured === 1 ? '' : 's'} measured{x.waiting ? ` · ${x.waiting} not worked out yet` : ''}</span>}>
      {!x.measured ? <Empty>Closed intraday trades are measured every evening from Zerodha 5-minute prices — or open a trade and press <b>Work it out</b>.</Empty> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {tiles.map(([k, v, note, tone]) => (
              <div key={k} className="rounded-xl bg-muted/60 px-3 py-2.5">
                <p className="text-[11px] text-muted-foreground">{k}</p>
                <p className={cn('text-xl font-bold tabular-nums', tone)}>{v}</p>
                <p className="text-[11px] text-muted-foreground">{note}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">"Holding on" keeps your own stop loss and target from the moment you exited, else closes at 3:15 pm. Before charges.</p>
        </>
      )}
    </Panel>
  )
}

/* Daily rules: days where a trade was taken after a rule was reached
   (max trades / stop after N losses / max loss a day), and what those
   trades made. `g` = stats.guard. */
function GuardPanel({ g }) {
  if (!g) return null
  const r = g.rules || {}
  const set = [r.max_trades && `max ${r.max_trades} trades`, r.max_losses && `stop after ${r.max_losses} losses`, r.max_day_loss && `max loss ${inr(r.max_day_loss)}`].filter(Boolean)
  return (
    <Panel title="Daily rules" icon={<CalendarCheck />} aside={g.on ? <span className="text-xs text-muted-foreground">{set.join(' · ')} a day</span> : null}>
      {!g.on ? <Empty>Set daily rules in Risk settings (max trades a day, stop after losing trades, max loss a day) — the days you traded on after a rule are counted here.</Empty> : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-muted/60 px-3 py-2.5">
              <p className="text-[11px] text-muted-foreground">Days you traded on after a rule</p>
              <p className={cn('text-xl font-bold tabular-nums', g.days_broken && 'text-danger')}>{g.days_broken} <span className="text-sm font-medium text-muted-foreground">of {g.days_traded} days</span></p>
            </div>
            <div className="rounded-xl bg-muted/60 px-3 py-2.5">
              <p className="text-[11px] text-muted-foreground">Trades taken after the limit</p>
              <p className="text-xl font-bold tabular-nums">{g.after_trades}</p>
            </div>
            <div className="rounded-xl bg-muted/60 px-3 py-2.5">
              <p className="text-[11px] text-muted-foreground">What those trades made</p>
              <p className={cn('text-xl font-bold tabular-nums', plTone(g.after_pl))}>{inr(g.after_pl, { sign: true })}</p>
            </div>
          </div>
          {g.days?.length ? (
            <div className="mt-3 space-y-1 text-xs">
              {g.days.map((d) => (
                <div key={d.date} className="flex flex-wrap justify-between gap-2 border-b border-border/50 pb-1">
                  <span><b>{when(d.date)}</b> <span className="text-muted-foreground">· {d.trades} trades · {d.rules.join(', ')}</span></span>
                  <span className="tabular-nums">{d.after} after the limit · <b className={plTone(d.after_pl)}>{inr(d.after_pl, { sign: true })}</b></span>
                </div>
              ))}
            </div>
          ) : <p className="mt-3 rounded-xl bg-success-soft px-3 py-2 text-sm font-semibold text-success">You kept every daily rule in this period.</p>}
        </>
      )}
    </Panel>
  )
}

/* Planned R (target ÷ stop, one-leg trades with both) against the R each
   trade really made, and where the trades ended. `p` = stats.plan. */
function PlanPanel({ p }) {
  if (!p) return null
  const R = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v}R`)
  const tone = { 'Reached the target': 'bg-success/70', 'Profit, out before the target': 'bg-success/40',
    'Small loss, out before the stop': 'bg-danger/40', 'Stopped out at the plan': 'bg-danger/60', 'Lost more than the stop': 'bg-danger' }
  const max = Math.max(1, ...(p.buckets || []).map((b) => b.trades))
  return (
    <Panel title="Planned vs actual" icon={<Goal />}
      aside={p.trades ? <span className="text-xs text-muted-foreground">{p.trades} trade{p.trades === 1 ? '' : 's'} with a stop loss and a target{p.no_plan ? ` · ${p.no_plan} without` : ''}</span> : null}>
      {!p.trades ? <Empty>Fill both the stop loss and the target on your trades — the R you planned is compared with the R you got.</Empty> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="grid grid-cols-2 gap-3">
            {[['Average planned', R(p.avg_planned), 'target ÷ stop'], ['Average you got', R(p.avg_actual), 'every trade, after charges'],
              ['Winners: planned → got', `${R(p.avg_win_planned)} → ${R(p.avg_win_actual)}`, 'on trades that made money'],
              ['Of the plan you kept', p.captured_pct != null ? `${p.captured_pct}%` : '—', 'winners\' R ÷ their planned R']].map(([k, v, note]) => (
              <div key={k} className="rounded-xl bg-muted/60 px-3 py-2.5">
                <p className="text-[11px] text-muted-foreground">{k}</p>
                <p className="text-xl font-bold tabular-nums">{v}</p>
                <p className="text-[11px] text-muted-foreground">{note}</p>
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            {p.buckets.map((b) => (
              <div key={b.name} className="grid grid-cols-[minmax(150px,auto)_1fr_auto] items-center gap-2 text-xs">
                <span className="truncate font-medium">{b.name}</span>
                <div className="h-6 rounded-md bg-muted/60"><div className={cn('h-6 rounded-md', tone[b.name])} style={{ width: `${(b.trades / max) * 100}%` }} /></div>
                <span className="w-32 text-right tabular-nums">{b.trades}× · <b className={plTone(b.net_pl)}>{compactInr(b.net_pl)}</b></span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Panel>
  )
}

/* Trade Journal insights: discipline (mistakes cost, clean vs tagged,
   emotions), scan followed vs changed, risk-limit breaches, and results by
   weekday, entry hour, strategy, style and instrument. `stats` = /api/journal. */
export function JournalInsights({ stats: s, onOpenTrade, className }) {
  if (!s) return null
  const cmp = [['Clean trades', s.clean, 'no mistake tagged', 'success'], ['Trades with a mistake', s.tagged, 'at least one tag', 'danger']]
  return (
    <div className={cn('space-y-4 lg:space-y-5', className)}>
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5 print:grid-cols-1">
        <section className="rounded-2xl bg-hero p-5 text-hero-foreground shadow-lift lg:col-span-5 2xl:col-span-4">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary"><Brain className="size-4" />Discipline</p>
          <p className="mt-2 text-sm opacity-80">Mistakes cost you</p>
          <p className="flex flex-wrap items-center gap-3 text-4xl font-bold tabular-nums">{inr(-s.mistakes_cost)}<span className={cn('rounded-full px-3 py-1 text-sm font-bold text-white', s.mistakes_cost > 0 ? 'bg-danger' : 'bg-success')}>{s.mistakes_cost > 0 ? '▼ Lost to mistakes' : '✓ Clean'}</span></p>
          <p className="mt-1 text-xs opacity-80">{s.mistakes?.[0] ? <>Costliest habit: <b className="text-primary">{s.mistakes[0].name}</b> ({inr(-s.mistakes[0].lost)} over {s.mistakes[0].trades} trade{s.mistakes[0].trades > 1 ? 's' : ''})</> : 'No mistakes tagged in this period — well done.'}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {cmp.map(([k, v, note, c]) => (
              <div key={k} className={cn('rounded-xl border-l-4 bg-white/10 px-3 py-2', c === 'success' ? 'border-success' : 'border-danger')}>
                <p className="text-[11px] opacity-80">{k}</p>
                <p className="text-lg font-bold tabular-nums">{compactInr(v?.net_pl)}</p>
                <p className="text-[11px] opacity-80">{v?.trades || 0} trades · {v?.win_rate ?? '—'}% won</p>
                <p className="text-[10px] opacity-60">{note}</p>
              </div>
            ))}
          </div>
        </section>
        <Panel title="What each mistake cost" icon={<Crosshair />} className="lg:col-span-7 2xl:col-span-8">
          {!s.mistakes?.length ? <Empty>Tag mistakes on your trades (No stop loss, Exited early…) and their cost shows here.</Empty> : (
            <div className="space-y-1.5">
              {s.mistakes.map((m) => {
                const max = Math.max(1, ...s.mistakes.map((x) => x.lost))
                return (
                  <div key={m.name} className="grid grid-cols-[140px_1fr_auto] items-center gap-2 text-xs">
                    <span className="truncate font-medium">{m.name}</span>
                    <div className="h-6 rounded-md bg-muted/60"><div className="h-6 rounded-md bg-danger/70" style={{ width: `${(m.lost / max) * 100}%` }} /></div>
                    <span className="w-32 text-right tabular-nums"><b className="text-danger">{inr(-m.lost)}</b><span className="text-muted-foreground"> · {m.trades}×</span></span>
                  </div>
                )
              })}
            </div>
          )}
        </Panel>
      </div>

      <TablePanel x={s.table} />
      <GuardPanel g={s.guard} />
      <PlanPanel p={s.plan} />

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5 print:grid-cols-3">
        <Panel title="Scan vs own trades" icon={<Radar />}><Bars rows={s.by_scan} empty="Log trades from a scan report to compare." /></Panel>
        <Panel title="Emotion at entry" icon={<HeartPulse />}><Bars rows={s.emotions} empty="Pick how you felt when you log a trade." /></Panel>
        <Panel title="Risk limit" icon={<ShieldAlert />}
          aside={s.risk_limit ? <span className="text-xs text-muted-foreground">{s.settings.risk_pct}% of {compactInr(s.settings.capital)} = <b className="text-foreground">{inr(s.risk_limit)}</b></span> : null}>
          {!s.risk_limit ? <Empty>Set your capital in Risk settings to check every trade against the {s.settings?.risk_pct || 2}% limit.</Empty> : !s.risk_breaches.length
            ? <p className="rounded-xl bg-success-soft px-3 py-3 text-sm font-semibold text-success">Every trade stayed within your {s.settings.risk_pct}% limit.</p>
            : (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-danger">{s.risk_breaches.length} trade{s.risk_breaches.length > 1 ? 's' : ''} risked more than {s.settings.risk_pct}%</p>
                {s.risk_breaches.slice(0, 6).map((b) => (
                  <button key={b.id} type="button" onClick={() => onOpenTrade?.(b.id)} className="flex w-full items-center justify-between rounded-lg bg-danger-soft px-3 py-1.5 text-left text-xs hover:ring-1 hover:ring-danger/40">
                    <span><b>{b.underlying}</b> · {when(b.date)}</span>
                    <span className="font-bold text-danger tabular-nums">{inr(b.risk_inr)} ({b.pct}%)</span>
                  </button>
                ))}
              </div>
            )}
          {s.no_stop > 0 && <p className="mt-2 text-xs text-muted-foreground">{s.no_stop} trade{s.no_stop > 1 ? 's have' : ' has'} no stop loss or risk — R and the limit can't be checked for {s.no_stop > 1 ? 'them' : 'it'}.</p>}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5 print:grid-cols-2">
        <Panel title="By weekday" icon={<CalendarRange />}><Columns rows={s.by_weekday} empty="Not enough closed trades yet." /></Panel>
        <Panel title="By entry time" icon={<AlarmClock />}><Columns rows={s.by_hour} empty="Add entry times to see which hours work for you." /></Panel>
      </div>
      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5 print:grid-cols-3">
        <Panel title="By strategy" icon={<Layers />}><Bars rows={s.by_strategy} /></Panel>
        <Panel title="By instrument" icon={<Layers />}><Bars rows={s.by_underlying?.slice(0, 8)} /></Panel>
        <Panel title="By style" icon={<Layers />}><Bars rows={s.by_style} /></Panel>
        <Panel title="My own trades — by reason" icon={<Layers />} className="lg:col-span-3"><Bars rows={s.by_setup} empty="Give a reason when you log an own trade (breakout, news…) to see which works." /></Panel>
      </div>
    </div>
  )
}

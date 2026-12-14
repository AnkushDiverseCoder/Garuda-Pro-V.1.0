import { useState } from 'react'
import { Clock, Flame, LineChart, Target, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Card, Skeleton } from '@/components/ui'
import { useScorecard } from '@/hooks/usePro'

/* Scan Scorecard (owner, 14 Dec 2026): which scan, which time and which call
   has worked — from the results the evening checker saved on real prices.
   Every table has the same columns and a plain verdict. */
const PERIODS = [['1m', 'This month'], ['3m', '3 months'], ['12m', '12 months'], ['all', 'All time']]
const WHAT = [['', 'All'], ['NIFTY', 'Nifty50'], ['BANKNIFTY', 'BankNifty'], ['SENSEX', 'Sensex'], ['STOCK', 'F&O stock']]

const rs = (n) => (n == null ? '—' : `${n < 0 ? '−' : n > 0 ? '+' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`)
const tone = (n) => (n > 0 ? 'text-success' : n < 0 ? 'text-danger' : '')

function verdict(r) {
  if (!r.trades || r.trades < 5) return { text: 'Too few trades yet', cls: 'bg-muted text-muted-foreground' }
  if (r.net > 0 && r.hit >= 50) return { text: 'Working — trust more', cls: 'bg-success-soft text-success' }
  if (r.net > 0) return { text: 'Profit, low hit rate', cls: 'bg-primary-soft text-foreground' }
  return { text: 'Losing — be careful', cls: 'bg-danger-soft text-danger' }
}

function Chips({ items, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1 rounded-full bg-muted p-1">
      {items.map(([v, t]) => (
        <button key={v} type="button" onClick={() => onChange(v)} aria-pressed={value === v}
          className={cn('rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors', value === v ? 'bg-ink text-ink-foreground shadow-soft' : 'text-muted-foreground hover:text-foreground')}>{t}</button>
      ))}
    </div>
  )
}

function Kpi({ icon: Icon, label, value, sub, valueClass }) {
  return (
    <div className="rounded-2xl bg-card p-4 shadow-soft">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><Icon className="size-3.5" />{label}</p>
      <p className={cn('mt-1 text-2xl font-bold tabular-nums', valueClass)}>{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  )
}

function Board({ title, hint, rows, unit = 'rs' }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-5 pb-2 pt-5">
        <h3 className="font-semibold">{title}</h3>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {rows.length === 0
        ? <p className="px-5 pb-6 text-sm text-muted-foreground">Nothing in this period.</p>
        : <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr><th className="px-5 py-2 font-semibold">Name</th><th className="px-2 py-2 text-right font-semibold">Trades</th><th className="px-2 py-2 text-right font-semibold">Won · Lost</th><th className="w-40 px-2 py-2 font-semibold">Hit rate</th><th className="px-2 py-2 text-right font-semibold">{unit === 'pct' ? 'Total %' : 'Net P&L'}</th><th className="px-5 py-2 font-semibold">Verdict</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => {
                  const v = verdict(r)
                  return (
                    <tr key={r.name}>
                      <td className="px-5 py-2.5 font-medium">{r.name}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{r.trades}<span className="text-xs text-muted-foreground">{r.scans > r.trades ? ` / ${r.scans}` : ''}</span></td>
                      <td className="px-2 py-2.5 text-right tabular-nums"><span className="text-success">{r.won}</span> · <span className="text-danger">{r.lost}</span></td>
                      <td className="px-2 py-2.5">
                        {r.hit == null ? '—' : (
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-danger-soft"><div className="h-full rounded-full bg-success" style={{ width: `${r.hit}%` }} /></div>
                            <span className="w-11 text-right text-xs font-semibold tabular-nums">{r.hit}%</span>
                          </div>
                        )}
                      </td>
                      <td className={cn('px-2 py-2.5 text-right font-semibold tabular-nums', tone(r.net))}>{unit === 'pct' ? `${r.net > 0 ? '+' : ''}${r.net}%` : rs(r.net)}</td>
                      <td className="px-5 py-2.5"><span className={cn('whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', v.cls)}>{v.text}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>}
    </Card>
  )
}

export function ScanScorecard({ className }) {
  const [period, setPeriod] = useState('3m')
  const [what, setWhat] = useState('')
  const r = useScorecard(period, what)
  const d = r.data && !r.data.error ? r.data : null
  const t = d?.totals
  const streak = t?.streak?.count ? `${t.streak.count} ${t.streak.kind === 'win' ? 'won' : 'lost'} in a row` : '—'

  return (
    <div className={cn('space-y-4 lg:space-y-5', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Chips label="Period" items={PERIODS} value={period} onChange={setPeriod} />
        <Chips label="Instrument" items={WHAT} value={what} onChange={setWhat} />
      </div>

      {r.state === 'loading' && !d && <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>}
      {(r.state === 'error' || r.state === 'offline') && <Alert tone="danger" title={r.error} />}

      {t && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6 lg:gap-4">
            <Kpi icon={LineChart} label="Trades taken" value={t.trades} sub={`${t.scans} scans · ${t.scans - t.trades} said no trade / waiting`} />
            <Kpi icon={Trophy} label="Won · Lost" value={<><span className="text-success">{t.won}</span> · <span className="text-danger">{t.lost}</span></>} />
            <Kpi icon={Target} label="Hit rate" value={t.hit == null ? '—' : `${t.hit}%`} sub="won ÷ trades" />
            <Kpi icon={LineChart} label="Net P&L" value={rs(t.net)} valueClass={tone(t.net)} sub="per scan's lot size" />
            <Kpi icon={Clock} label="Average win · loss" value={<span className="text-lg"><span className="text-success">{rs(t.avg_win)}</span> · <span className="text-danger">{rs(t.avg_loss)}</span></span>} sub={`best ${rs(t.best)} · worst ${rs(t.worst)}`} />
            <Kpi icon={Flame} label="Current run" value={<span className="text-lg">{streak}</span>} />
          </div>
          {d.waiting > 0 && <p className="text-xs text-muted-foreground">{d.waiting} scan(s) are still waiting for the evening result check — they are not counted yet.</p>}

          <div className="grid gap-4 2xl:grid-cols-2 lg:gap-5">
            <Board title="Which scan works best?" hint="Each instrument × Buying / Selling" rows={d.by_scan} />
            <Board title="Which time works best?" hint="Time the scan was run" rows={d.by_window} />
            <Board title="Which call works best?" hint="The scan's decision" rows={d.by_call} />
            <Board title="Month by month" rows={d.by_month} />
          </div>
          {d.swing && <Board title="Swing Scan (stocks)" hint="Results in % per trade — buy-above price to stop loss or target" rows={[{ name: 'Breakout + Pullback picks', ...d.swing }]} unit="pct" />}
        </>
      )}
    </div>
  )
}

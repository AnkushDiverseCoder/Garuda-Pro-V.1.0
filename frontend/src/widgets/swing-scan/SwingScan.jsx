import { useState } from 'react'
import { Link } from 'react-router-dom'
import { NotebookPen, Play, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Button, Card, Progress, Skeleton } from '@/components/ui'
import { TvLink } from '@/components/common'
import { useSwing } from '@/hooks/usePro'

/* Swing Scan (owner, 14 Dec 2026): 2–15 day buy trades in F&O stocks, made
   by itself every trading day after the close. Each pick: buy above, stop
   loss, target (2 × risk). Picks are followed every evening until won / lost.
   canRun = the Admin's "Run now" button. */
const rs = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`)
const day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '')
const STATUS = {
  waiting: ['Not bought yet', 'bg-muted text-muted-foreground'],
  open: ['Bought — running', 'bg-primary-soft text-foreground'],
  win: ['Target hit', 'bg-success-soft text-success'],
  loss: ['Stop loss hit', 'bg-danger-soft text-danger'],
  flat: ['Closed after 15 days', 'bg-muted text-foreground'],
  'no-trade': ['Never bought', 'bg-muted text-muted-foreground'],
}

function Pick({ p }) {
  const [label, cls] = STATUS[p.status] || STATUS.waiting
  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-lg font-bold">{p.symbol}<TvLink name={p.symbol} /></p>
          <p className="text-xs text-muted-foreground">{p.why}</p>
        </div>
        <span className={cn('whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase', p.setup === 'Breakout' ? 'bg-primary text-primary-foreground' : 'bg-coral-soft text-coral')}>{p.setup}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-muted/60 p-2"><p className="text-[11px] text-muted-foreground">Buy above</p><p className="font-bold tabular-nums">{rs(p.entry)}</p></div>
        <div className="rounded-xl bg-danger-soft p-2"><p className="text-[11px] text-muted-foreground">Stop loss</p><p className="font-bold tabular-nums text-danger">{rs(p.stop_loss)}</p></div>
        <div className="rounded-xl bg-success-soft p-2"><p className="text-[11px] text-muted-foreground">Target</p><p className="font-bold tabular-nums text-success">{rs(p.target)}</p></div>
      </div>
      <p className="text-xs text-muted-foreground">Risk {p.risk_pct}% per share · RSI {p.rsi} · scan of {day(p.date)}{p.last ? ` · now ${rs(p.last)}` : ''}</p>
      <div className="mt-auto flex flex-wrap items-center gap-2">
        <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', cls)}>{label}{p.pnl_pct != null ? ` ${p.pnl_pct > 0 ? '+' : ''}${p.pnl_pct}%` : ''}</span>
        {['waiting', 'open'].includes(p.status) && (
          <Button asChild size="sm" variant="soft" className="ml-auto"><Link to={`/app/journal?scan=${encodeURIComponent(p.id)}`}><NotebookPen />Log this trade</Link></Button>
        )}
      </div>
    </Card>
  )
}

export function SwingScan({ canRun = false, className }) {
  const s = useSwing()
  const [msg, setMsg] = useState('')
  const d = s.data && !s.data.error ? s.data : null
  const st = d?.status || {}

  return (
    <div className={cn('space-y-4 lg:space-y-5', className)}>
      <Card className="flex flex-wrap items-center gap-4 p-5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><TrendingUp className="size-6" /></span>
        <div className="min-w-0 flex-1 basis-72">
          <p className="font-semibold">{d?.day ? `Picks from the close of ${day(d.day)}` : 'No swing scan yet'}</p>
          <p className="text-sm text-muted-foreground">
            {d?.run ? `${d.run.checked} F&O stocks checked · ${d.run.found} picks. ` : ''}
            Made by itself every trading day after 3:50 pm. Buy only if the price crosses "Buy above" in the next 3 days.
          </p>
        </div>
        {canRun && (
          <Button variant="ink" disabled={s.running} onClick={async () => { setMsg(''); const r = await s.run(); if (!r.ok) setMsg(r.error) }}>
            <Play />{s.running ? 'Scanning…' : 'Run now'}
          </Button>
        )}
        {s.running && <div className="w-full"><Progress value={st.total ? Math.round((st.done / st.total) * 100) : 5} /><p className="mt-1 text-xs text-muted-foreground">{st.done} of {st.total || '…'} stocks</p></div>}
      </Card>
      {msg && <Alert tone="danger" title={msg} />}
      {(s.state === 'error' || s.state === 'offline') && <Alert tone="danger" title={s.error} />}
      {s.state === 'loading' && !d && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-56 rounded-3xl" />)}</div>}

      {d && (
        <>
          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Today's picks</h2>
            {d.picks.length === 0
              ? <p className="rounded-2xl bg-muted/50 px-4 py-8 text-center text-sm text-muted-foreground">{d.day ? 'No stock passed the checks at the last close. That is fine — no trade is also a decision.' : 'The first list comes after today\'s close.'}</p>
              : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 min-[1800px]:grid-cols-5">{d.picks.map((p) => <Pick key={p.id} p={p} />)}</div>}
          </section>
          {d.following.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold">Earlier picks still running</h2>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 min-[1800px]:grid-cols-5">{d.following.map((p) => <Pick key={p.id} p={p} />)}</div>
            </section>
          )}
          {d.closed.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold">Finished picks</h2>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 min-[1800px]:grid-cols-5">{d.closed.map((p) => <Pick key={p.id} p={p} />)}</div>
            </section>
          )}
        </>
      )}
    </div>
  )
}

import { useState } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { inr, sign } from '@/lib/market'
import { Skeleton } from '@/components/ui'
import { TvLink } from '@/components/common'
import { useIntradayFive } from '@/hooks/useIntradayFive'

/* Intraday 5 — the five intraday cash stocks (owner, 18 Dec 2026) with the
   live checks of the two approved rules: opening range, VWAP side, strength
   vs Nifty, in play, and a BUY / SELL setup with entry, stop loss, target and
   quantity for ₹1,000 risk. Spares only on "Show spares". Information only. */
export function IntradayFive({ className }) {
  const [spares, setSpares] = useState(false)
  const { data, state } = useIntradayFive(spares)
  if (!data && state === 'loading') return <Skeleton className={cn('h-72 w-full rounded-2xl', className)} />
  if (data && data.connected === false) return <Note className={className}>{data.note}</Note>
  if (!data?.rows) return <Note className={className}>{data?.error || 'Could not read the Intraday 5 checks.'}</Note>
  const main = data.rows.filter((r) => !r.spare)
  const extra = data.rows.filter((r) => r.spare)
  return (
    <div className={cn('space-y-2.5', className)}>
      {main.map((r) => <StockRow key={r.sym} r={r} limitHit={data.used >= data.max} />)}
      {spares && extra.length > 0 && (
        <>
          <p className="pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Spares</p>
          {extra.map((r) => <StockRow key={r.sym} r={r} />)}
        </>
      )}
      <button type="button" onClick={() => setSpares((v) => !v)}
        className="flex w-full items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground">
        {spares ? 'Hide spares' : 'Show spares'}<ChevronDown className={cn('size-3.5 transition-transform', spares && 'rotate-180')} />
      </button>
      <p className="text-center text-[11px] text-muted-foreground">
        Setups today {data.used} of {data.max} · risk ₹{inr(data.risk_inr)} a trade · checked each 5-min candle{data.as_of ? ` · ${data.as_of}` : ''} · no new entry after 1:30 pm, exit by 3:10 pm · information only
      </p>
    </div>
  )
}

function Note({ className, children }) {
  return <p className={cn('rounded-2xl bg-muted px-4 py-8 text-center text-sm text-muted-foreground', className)}>{children}</p>
}

function Chip({ children, tone }) {
  return <span className={cn('rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums', tone || 'bg-card text-muted-foreground')}>{children}</span>
}

function StockRow({ r, limitHit = false }) {
  const up = (r.pct ?? 0) >= 0
  const live = r.setups?.filter((s) => !s.limited) || []
  const notes = [r.orb, r.pullback].filter(Boolean)
  return (
    <div className="rounded-2xl bg-muted px-3 py-2.5 sm:px-4">
      <div className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sand-soft text-[11px] font-bold">{r.sym.slice(0, 2)}</span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 truncate text-sm font-semibold">{r.sym}<span className="text-[11px] font-normal text-muted-foreground">{r.sector}</span></p>
          <div className="mt-1 flex flex-wrap gap-1">
            {r.or_high != null && <Chip>Range {inr(r.or_low)}–{inr(r.or_high)}</Chip>}
            {r.vwap != null && <Chip>{r.above_vwap ? 'Above' : 'Below'} VWAP {inr(r.vwap)}</Chip>}
            {r.vs_nifty && <Chip>{r.vs_nifty === 'stronger' ? 'Stronger' : 'Weaker'} than Nifty</Chip>}
            {r.in_play != null && <Chip tone={r.in_play ? 'bg-hero text-primary' : undefined}>
              {r.in_play ? 'In play' : 'Quiet'} · gap {r.gap_pct ?? 0}%{r.relv ? ` · volume ${r.relv}×` : ''}</Chip>}
          </div>
        </div>
        <TvLink name={r.sym} className="hidden sm:inline-flex" />
        {r.ltp != null && r.pct != null && (
          <div className="text-right">
            <p className="text-xs text-muted-foreground">₹{inr(r.ltp)}</p>
            <p className={cn('flex items-center justify-end gap-0.5 text-sm font-bold', up ? 'text-success' : 'text-danger')}>
              {up ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}{sign(r.pct)}{r.pct.toFixed(2)}%
            </p>
          </div>
        )}
      </div>
      {r.error && <p className="mt-1.5 text-[11px] text-muted-foreground">{r.error}</p>}
      {(r.setups || []).map((s) => (
        <div key={s.kind + s.side} className={cn('mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-card px-2.5 py-1.5 text-[11px]', s.limited && 'opacity-60')}>
          <span className={cn('rounded px-1.5 py-0.5 font-bold', s.side === 'BUY' ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>{s.side} setup</span>
          <span className="font-semibold">{s.kind} · {s.time}</span>
          {s.limited ? <span className="text-muted-foreground">Day limit reached (2 of 2) — skip</span> : (
            <>
              <span>Entry ~₹{inr(s.entry)}</span>
              <span className="text-danger">SL ₹{inr(s.sl)}</span>
              <span className="text-success">Target ₹{inr(s.target)}</span>
              <span>Qty {s.qty}</span>
              <span className="text-muted-foreground">SL to cost at ₹{inr(s.cost_at)}</span>
            </>
          )}
        </div>
      ))}
      {!live.length && !r.error && (
        <p className="mt-1.5 text-[11px] text-muted-foreground">
          {limitHit && !r.spare && !r.setups?.length ? 'Day limit reached (2 of 2). ' : ''}{notes.join(' · ')}
        </p>
      )}
    </div>
  )
}

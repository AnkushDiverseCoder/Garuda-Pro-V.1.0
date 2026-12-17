import { Activity, LineChart, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { tvOptionUrl, tvUrl } from '@/lib/tradingview'
import { Badge, Button, Switch } from '@/components/ui'
import { MOMENTUM_MATCH, MOMENTUM_STATE, useMomentumCheck } from '@/hooks/useMomentumCheck'

/* Beside an intraday option report, never inside it (owner, 17 Dec 2026):
   TradingView buttons for the spot chart and each option leg, and an optional
   momentum check (1-hour trend + 5-minute entry, as at the scan's time) for team
   members who compare it with the report by hand. Information only — the report,
   its PDF and the result check are untouched. `result` = a live scan payload or
   a saved Scan History item. */
const SPOT = { NIFTY: 'NIFTY 50', BANKNIFTY: 'NIFTY BANK', SENSEX: 'SENSEX' }
const shortExp = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : '')

function Frame({ title, f }) {
  const s = MOMENTUM_STATE[f?.state] || MOMENTUM_STATE.none
  return (
    <div className="min-w-0 flex-1 basis-56 rounded-xl bg-muted px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{title}</p>
      <p className={cn('font-semibold', s.side > 0 && 'text-success', s.side < 0 && 'text-danger')}>{s.label}</p>
      {f?.rsi != null && (
        <p className="text-[11px] tabular-nums text-muted-foreground">RSI {f.rsi} · EMA {f.ema} · WMA {f.wma} · candle {f.candle}</p>
      )}
    </div>
  )
}

export function ReportChartCheck({ result, className }) {
  const meta = result?.meta || {}
  const target = String(result?.target || meta.target || '').toUpperCase()
  const name = target === 'STOCK' ? String(result?.name || result?.subject || '').toUpperCase() : target
  const chart = result?.chart || meta.chart || {}
  const card = result?.card || meta.card || {}
  const expiry = chart.expiry || result?.expiry || meta.expiry
  const id = result?.history_id || result?.id
  const legs = (card.trade?.legs || []).filter((l) => l.strike && l.option_type)
  const spotUrl = tvUrl(SPOT[name] || name, '5min')
  const m = useMomentumCheck(id)
  if (!result || (!spotUrl && !legs.length && !id)) return null
  const d = m.data
  const match = MOMENTUM_MATCH[d?.match] || null

  return (
    <section className={cn('no-print space-y-3 rounded-2xl border border-border/60 bg-card p-4 shadow-soft sm:px-5', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-1 flex items-center gap-1.5 text-sm font-semibold"><LineChart className="size-4" />Charts on TradingView</p>
        {spotUrl && (
          <Button asChild size="sm" variant="soft">
            <a href={spotUrl} target="_blank" rel="noopener noreferrer"><LineChart />Spot chart · {SPOT[name] || name}</a>
          </Button>
        )}
        {legs.map((l) => {
          const url = tvOptionUrl(name, expiry, l.strike, l.option_type)
          return url && (
            <Button key={`${l.strike}${l.option_type}${l.action}`} asChild size="sm" variant="soft">
              <a href={url} target="_blank" rel="noopener noreferrer"><LineChart />Option chart · {shortExp(expiry)} {Number(l.strike).toLocaleString('en-IN')} {l.option_type}</a>
            </Button>
          )
        })}
        {id && (
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <Activity className="size-3.5" />Show momentum check
            <Switch checked={m.on} onCheckedChange={m.setOn} aria-label="Show momentum check" />
          </label>
        )}
      </div>

      {m.on && id && (
        <div className="space-y-2">
          {m.state === 'loading' && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Working out the momentum at the scan time…</p>}
          {(m.state === 'error' || m.state === 'offline') && <p className="text-sm text-muted-foreground">{m.error}</p>}
          {d && d.status !== 'ok' && m.state === 'ok' && <p className="text-sm text-muted-foreground">{d.note}</p>}
          {d?.status === 'ok' && (
            <>
              <div className="flex flex-wrap gap-2">
                <Frame title="1 hour — trend" f={d.hour} />
                <Frame title="5 minutes — entry" f={d['5min']} />
                {match && (
                  <div className="min-w-0 flex-1 basis-56 rounded-xl bg-muted px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">Compared with the report ({d.decision || 'no decision'})</p>
                    <Badge variant={match.tone} className="mt-0.5">{match.label}</Badge>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{match.hint}</p>
                  </div>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Information only, as at the scan time ({d.at}) — it does not change the report or its result. Same direction → go ahead; not matching → wait. Your decision.
              </p>
            </>
          )}
        </div>
      )}
    </section>
  )
}

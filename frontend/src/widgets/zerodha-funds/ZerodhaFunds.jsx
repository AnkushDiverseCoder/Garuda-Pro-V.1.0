import { CalendarClock, Landmark } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { usePortfolio, rupees } from '@/hooks/usePortfolio'

const pct = (v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}%`
const tone = (v) => (v > 0 ? 'text-success' : v < 0 ? 'text-danger' : '')
const nice = (iso) => (iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—')

/* Mutual funds (Zerodha Coin) and SIPs. */
export function ZerodhaFunds({ className }) {
  const { funds, sips, totals: t, state, broker } = usePortfolio()
  if (!t) return state === 'loading' ? <Skeleton className={cn('h-72 w-full rounded-3xl', className)} /> : null
  const active = sips.filter((s) => s.status === 'ACTIVE')
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Landmark className="size-5" />Mutual funds <span className="text-sm font-normal text-muted-foreground">({funds.length})</span></h3>
        {funds.length > 0 && (
          <span className="ml-auto text-sm">Invested <b>{rupees(t.mf_invested)}</b> · Value <b>{rupees(t.mf_value)}</b> · <b className={tone(t.mf_value - t.mf_invested)}>{rupees(t.mf_value - t.mf_invested)}</b>{t.mf_day_pnl != null && <> · today <b className={tone(t.mf_day_pnl)}>{rupees(t.mf_day_pnl)}</b></>}</span>
        )}
      </div>
      {funds.length ? (
        <Table>
          <THead><TR><TH>Fund</TH><TH className="text-right">Units</TH><TH className="text-right">Avg NAV</TH><TH className="text-right">NAV</TH><TH className="text-right">Invested</TH><TH className="text-right">Value</TH><TH className="text-right">P&amp;L</TH><TH className="text-right">P&amp;L %</TH></TR></THead>
          <TBody>
            {funds.map((f) => (
              <TR key={f.symbol + f.folio}>
                <TD><div className="max-w-80 truncate font-semibold">{f.fund}</div><div className="text-[11px] text-muted-foreground">{f.folio ? `Folio ${f.folio} · ` : ''}{f.nav_date ? `NAV of ${nice(f.nav_date)}${f.nav_source === 'AMFI' ? ' (AMFI)' : ''} · ` : ''}{f.weight.toFixed(1)}% of total</div></TD>
                <TD className="text-right tabular-nums">{f.units.toFixed(3)}</TD>
                <TD className="text-right tabular-nums">{f.avg_nav.toFixed(2)}</TD>
                <TD className="text-right tabular-nums">{f.nav.toFixed(2)}</TD>
                <TD className="text-right tabular-nums">{rupees(f.invested)}</TD>
                <TD className="text-right tabular-nums font-semibold">{rupees(f.value)}</TD>
                <TD className={cn('text-right tabular-nums', tone(f.pnl))}>{rupees(f.pnl)}</TD>
                <TD className={cn('text-right tabular-nums font-semibold', tone(f.pnl_pct))}>{pct(f.pnl_pct)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : <p className="rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">{broker === 'Zerodha' ? 'No mutual funds in Zerodha Coin.' : `${broker} does not share mutual funds with Garuda.`}</p>}

      {active.length > 0 && (<>
      <h4 className="mt-6 flex items-center gap-2 pb-2 font-semibold"><CalendarClock className="size-4" />Running SIPs <span className="text-sm font-normal text-muted-foreground">· {active.length} · {rupees(t.monthly_sip)} a month</span></h4>
      {sips.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 min-[1800px]:grid-cols-4">
          {sips.map((s) => (
            <div key={s.id || s.fund} className={cn('rounded-2xl bg-muted/60 p-3', s.status !== 'ACTIVE' && 'opacity-60')}>
              <div className="truncate text-sm font-semibold">{s.fund}</div>
              <div className="mt-1 flex flex-wrap items-baseline gap-x-3 text-xs text-muted-foreground">
                <span><b className="text-base text-foreground">{rupees(s.amount)}</b> {s.frequency}</span>
                <span>{s.status === 'ACTIVE' ? `next ${nice(s.next)}` : s.status.toLowerCase()}</span>
                <span>{s.done} paid</span>
              </div>
            </div>
          ))}
        </div>
      ) : null}
      </>)}
    </Card>
  )
}

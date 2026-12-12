import { Activity } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { usePortfolio, rupees } from '@/hooks/usePortfolio'

const tone = (v) => (v > 0 ? 'text-success' : v < 0 ? 'text-danger' : '')

/* Today's trading: open positions (F&O / intraday) and today's orders. */
export function ZerodhaToday({ className }) {
  const { positions, orders, ordersCount, totals: t, state } = usePortfolio()
  if (!t) return state === 'loading' ? <Skeleton className={cn('h-60 w-full rounded-3xl', className)} /> : null
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Activity className="size-5" />Today’s trading</h3>
        <span className="ml-auto text-sm">Positions P&amp;L <b className={tone(t.positions_pnl)}>{rupees(t.positions_pnl)}</b> · {ordersCount} order{ordersCount === 1 ? '' : 's'}</span>
      </div>
      <div className="grid gap-5 [&>*]:min-w-0 xl:grid-cols-2">
        <div>
          <b className="text-sm">Positions</b>
          {positions.length ? (
            <Table>
              <THead><TR><TH>Instrument</TH><TH className="text-right">Qty</TH><TH className="text-right">Avg</TH><TH className="text-right">LTP</TH><TH className="text-right">P&amp;L</TH></TR></THead>
              <TBody>
                {positions.map((p) => (
                  <TR key={p.symbol + p.product}>
                    <TD><b>{p.symbol}</b><div className="text-[11px] text-muted-foreground">{p.exchange} · {p.product}{p.open ? '' : ' · closed'}</div></TD>
                    <TD className="text-right tabular-nums">{p.qty}</TD>
                    <TD className="text-right tabular-nums">{p.avg.toFixed(2)}</TD>
                    <TD className="text-right tabular-nums">{p.ltp.toFixed(2)}</TD>
                    <TD className={cn('text-right tabular-nums font-semibold', tone(p.pnl))}>{rupees(p.pnl)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : <p className="mt-2 rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">No positions today.</p>}
        </div>
        <div>
          <b className="text-sm">Orders</b>
          {orders.length ? (
            <Table>
              <THead><TR><TH>Time</TH><TH>Instrument</TH><TH>Side</TH><TH className="text-right">Qty</TH><TH className="text-right">Price</TH><TH>Status</TH></TR></THead>
              <TBody>
                {orders.map((o, i) => (
                  <TR key={i}>
                    <TD className="tabular-nums">{o.time}</TD>
                    <TD><b>{o.symbol}</b><div className="text-[11px] text-muted-foreground">{o.product} · {o.type}</div></TD>
                    <TD><span className={cn('font-bold', o.side === 'BUY' ? 'text-success' : 'text-danger')}>{o.side}</span></TD>
                    <TD className="text-right tabular-nums">{o.filled}/{o.qty}</TD>
                    <TD className="text-right tabular-nums">{o.price ? o.price.toFixed(2) : '—'}</TD>
                    <TD className="text-xs">{o.status}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : <p className="mt-2 rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">No orders today.</p>}
        </div>
      </div>
    </Card>
  )
}

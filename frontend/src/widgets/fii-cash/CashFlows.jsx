import { Landmark } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton } from '@/components/ui'
import { SignedNum, fmtIn, niceDate } from '@/components/common'
import { useFiiDii } from '@/hooks/useFlows'

function Party({ title, who, d }) {
  if (!d) return null
  const total = d.buy + d.sell || 1
  return (
    <div className="rounded-2xl bg-muted/60 p-4">
      <div className="flex items-baseline gap-2"><b>{title}</b><span className="text-[11px] text-muted-foreground">{who}</span></div>
      <p className="mt-3 text-[11px] uppercase tracking-wide text-muted-foreground">Net (bought − sold)</p>
      <p className="text-3xl font-semibold tracking-tight"><SignedNum v={d.net} d={2} /> <span className="text-sm font-medium text-muted-foreground">₹ Cr</span></p>
      <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="bg-success" style={{ width: `${(d.buy / total) * 100}%` }} />
        <div className="bg-danger" style={{ width: `${(d.sell / total) * 100}%` }} />
      </div>
      <div className="mt-2 flex justify-between text-xs">
        <span>Bought <b>₹{fmtIn(d.buy, 0)} Cr</b></span><span>Sold <b>₹{fmtIn(d.sell, 0)} Cr</b></span>
      </div>
    </div>
  )
}

/* Small bar per day: FII net and DII net (₹ crore). */
function CashBars({ rows }) {
  const max = Math.max(1, ...rows.flatMap((r) => [Math.abs(r.fii?.net || 0), Math.abs(r.dii?.net || 0)]))
  return (
    <div className="flex h-28 items-stretch gap-1 overflow-x-auto" role="img" aria-label="Daily FII and DII net cash flow">
      {rows.map((r) => (
        <div key={r.date} className="flex min-w-[18px] flex-1 flex-col" title={`${niceDate(r.date)} — FII ${fmtIn(r.fii?.net, 0)} Cr · DII ${fmtIn(r.dii?.net, 0)} Cr`}>
          {['fii', 'dii'].map((k) => {
            const v = r[k]?.net || 0
            const h = `${(Math.abs(v) / max) * 50}%`
            return (
              <div key={k} className="flex flex-1 flex-col">
                <div className="flex flex-1 items-end"><div className={cn('w-full rounded-t-sm', k === 'fii' ? 'bg-coral' : 'bg-ink', v < 0 && 'invisible')} style={{ height: v > 0 ? h : 0 }} /></div>
                <div className="flex flex-1 items-start"><div className={cn('w-full rounded-b-sm opacity-60', k === 'fii' ? 'bg-coral' : 'bg-ink', v >= 0 && 'invisible')} style={{ height: v < 0 ? h : 0 }} /></div>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/* Today's cash market: what FII and DII bought and sold (₹ crore), and the
   daily record the server has kept so far. */
export function CashFlows({ date = '', className }) {
  const { cash, cashTrend, cashSince, state, asOf } = useFiiDii(date)
  if (!cash) {
    if (state === 'loading') return <Skeleton className={cn('h-64 w-full rounded-3xl', className)} />
    if (!asOf) return null
    return (
      <Card className={cn('p-4 sm:p-6', className)}>
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Landmark className="size-5" />Cash market</h3>
        <p className="mt-3 rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">
          No cash figure for {niceDate(asOf, { day: '2-digit', month: 'short', year: 'numeric' })}. NSE shows only today’s cash buying and selling, so Garuda keeps its own daily record{cashSince ? ` — it starts on ${niceDate(cashSince, { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}. The F&amp;O figures on this page are available for every date.
        </p>
      </Card>
    )
  }
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Landmark className="size-5" />Cash market</h3>
        <span className="text-xs text-muted-foreground">shares bought and sold for delivery · NSE provisional · {cash.date}</span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Party title="FII / FPI" who="Foreign investors" d={cash.fii} />
        <Party title="DII" who="Domestic institutions" d={cash.dii} />
      </div>
      {cashTrend.length > 1 ? (
        <div className="mt-5">
          <div className="mb-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <b className="text-foreground">Daily net, last {cashTrend.length} days</b>
            <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-coral" />FII</span>
            <span className="flex items-center gap-1"><i className="size-2.5 rounded-sm bg-ink" />DII</span>
            <span>top half = net bought · bottom half = net sold</span>
          </div>
          <CashBars rows={cashTrend} />
        </div>
      ) : (
        <p className="mt-4 text-xs text-muted-foreground">NSE shows only today’s cash figure, so Garuda keeps its own daily record{cashSince ? ` (started ${niceDate(cashSince)})` : ''}. The daily chart appears here from the second day.</p>
      )}
    </Card>
  )
}

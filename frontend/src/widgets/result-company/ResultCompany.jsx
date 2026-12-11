import { ExternalLink, History, Loader2, Receipt, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Badge, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { PctText, fmtIn, niceDate } from '@/components/common'
import { useResultCompany } from '@/hooks/useFlows'

const nseLink = (s) => `https://www.nseindia.com/get-quotes/equity?symbol=${encodeURIComponent(s)}`

function Moves({ m, connected }) {
  if (!m) {
    return (
      <p className="rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">
        {connected ? 'Not enough price history around its past result dates.' : 'Connect Zerodha to see how much this stock moved on its past result days.'}
      </p>
    )
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,16rem)_1fr]">
      <div className="rounded-2xl bg-ink p-5 text-ink-foreground">
        <p className="text-xs text-white/60">Typical result move</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight">±{m.avg_abs.toFixed(1)}%</p>
        <p className="mt-2 text-xs text-white/60">average of the last {m.count} results · biggest {m.max_abs.toFixed(1)}% · closed higher {m.ups} of {m.count} times</p>
      </div>
      <Table>
        <THead><tr><TH>Result date</TH><TH className="text-right">On the day</TH><TH className="text-right">Next day</TH><TH className="text-right">2-day move</TH></tr></THead>
        <TBody>
          {m.items.map((x) => (
            <TR key={x.date}>
              <TD>{niceDate(x.date, { day: '2-digit', month: 'short', year: 'numeric' })}</TD>
              <TD className="text-right"><PctText v={x.day} /></TD>
              <TD className="text-right"><PctText v={x.next} /></TD>
              <TD className="text-right font-semibold"><PctText v={x.move} /></TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </div>
  )
}

function Quarters({ q, symbol }) {
  if (!q?.rows?.length || q.stale) {
    return (
      <Alert tone="info" title={q?.rows?.length ? `NSE’s quarter figures for ${symbol} stop at ${q.latest}` : `NSE has no quarter figures for ${symbol}`}>
        We don’t show old numbers as if they were current. See the latest filing on{' '}
        <a className="font-semibold underline" href={nseLink(symbol)} target="_blank" rel="noopener noreferrer">NSE<ExternalLink className="ml-0.5 inline size-3" /></a>.
      </Alert>
    )
  }
  return (
    <Table>
      <THead><tr><TH>Quarter</TH><TH className="text-right">Revenue (₹ Cr)</TH><TH className="text-right">vs year ago</TH><TH className="text-right">Net profit (₹ Cr)</TH><TH className="text-right">vs year ago</TH><TH className="text-right">EPS (₹)</TH></tr></THead>
      <TBody>
        {q.rows.map((r) => (
          <TR key={r.to}>
            <TD><b>{r.quarter}</b><p className="text-[11px] text-muted-foreground">filed {niceDate(r.filed, { day: '2-digit', month: 'short', year: 'numeric' })}</p></TD>
            <TD className="text-right tabular-nums">{fmtIn(r.revenue, 0)}</TD>
            <TD className="text-right"><PctText v={r.revenue_yoy} /></TD>
            <TD className="text-right tabular-nums">{fmtIn(r.profit, 0)}</TD>
            <TD className="text-right"><PctText v={r.profit_yoy} /></TD>
            <TD className="text-right tabular-nums">{r.eps ?? '—'}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  )
}

/* Everything about one company's results: facts, the typical move on result
   days (needs Zerodha), its last quarters and past result dates. */
export function ResultCompany({ symbol, event, className }) {
  const { info, state, error } = useResultCompany(symbol)
  if (state === 'loading' && !info) {
    return <div className={cn('space-y-3', className)}><p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />Reading NSE and price history…</p><Skeleton className="h-40 w-full rounded-2xl" /></div>
  }
  if (!info) return <Alert tone="danger" title={error || 'Could not load this company.'} className={className} />
  return (
    <div className={cn('space-y-6', className)}>
      <div className="flex flex-wrap gap-2">
        {event && <Badge variant="yellow" shape="tag">{event.is_result ? 'Results' : event.purpose} · {niceDate(event.date, { weekday: 'long', day: '2-digit', month: 'short' })}</Badge>}
        {info.fno ? <Badge variant="ink" shape="tag">F&amp;O · lot {info.lot ?? '—'}</Badge> : <Badge variant="muted" shape="tag">Not in F&amp;O</Badge>}
        {info.industry && <Badge variant="neutral" shape="tag">{info.industry}</Badge>}
        {event?.dividend && <Badge variant="butter" shape="tag">Dividend expected</Badge>}
        {info.listed_on && <Badge variant="muted" shape="tag">Listed {info.listed_on}</Badge>}
      </div>
      {event?.detail && <p className="rounded-2xl bg-muted/60 p-4 text-sm"><b>Board meeting agenda: </b>{event.detail}</p>}

      <section>
        <h4 className="mb-3 flex items-center gap-2 font-semibold"><Zap className="size-4" />How it moved on past result days</h4>
        <Moves m={info.moves} connected={info.connected} />
        <p className="mt-2 text-[11px] text-muted-foreground">2-day move = close before the result date to the close of the next trading day, so it covers results given during or after market hours. Option buyers use this as the “expected move”.</p>
      </section>

      <section>
        <h4 className="mb-3 flex items-center gap-2 font-semibold"><Receipt className="size-4" />Last quarters (standalone)</h4>
        <Quarters q={info.quarters} symbol={info.symbol} />
      </section>

      {info.past_dates?.length > 0 && (
        <section>
          <h4 className="mb-3 flex items-center gap-2 font-semibold"><History className="size-4" />Past result dates</h4>
          <div className="flex flex-wrap gap-2">
            {info.past_dates.map((d) => <Badge key={d} variant="neutral">{niceDate(d, { day: '2-digit', month: 'short', year: 'numeric' })}</Badge>)}
          </div>
        </section>
      )}
    </div>
  )
}

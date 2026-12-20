import { useState } from 'react'
import { ChevronRight, Loader2, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Table, THead, TBody, TR, TH, TD } from '@/components/ui'
import { TvLink, fmtIn } from '@/components/common'
import { REV_STATUS, REV_TEST, useEarlyReversal } from '@/hooks/useEarlyReversal'

/* My Analysis → Part 2 "Early reversal" button (owner, 20 Dec 2026; ON TRIAL).
   One small button with the count; the list opens in a side panel. Delete this folder,
   hooks/useEarlyReversal.js and backend/reversal_scan.py to remove it. */
const rs = (v) => (v == null ? '—' : `₹${fmtIn(v, 2)}`)
const day = (t) => (t ? new Date(`${t}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }) : '—')

export function EarlyReversal({ className }) {
  const [open, setOpen] = useState(false)
  const r = useEarlyReversal()
  const n = r.fresh.length
  const waiting = r.state === 'loading' || r.building

  return (
    <>
      <Button variant="soft" size="sm" className={cn('gap-1.5', className)} onClick={() => setOpen(true)}
        title="Price still falling, the chart shows a possible turn up — click to see the stocks">
        <RotateCcw />
        Early reversal
        {waiting ? <Loader2 className="animate-spin" />
          : <Badge variant={n ? 'butter' : 'muted'} className="tabular-nums">{r.ready ? n : '—'}</Badge>}
        <ChevronRight />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent side="right" className="w-full max-w-none sm:w-11/12 xl:w-4/5 2xl:w-3/5">
          <DialogHeader>
            <DialogTitle>Early reversal — {n} new {n === 1 ? 'stock' : 'stocks'}</DialogTitle>
            <DialogDescription>
              Price is still falling (below the KISS line), but the momentum touched 25 or below, made a bullish divergence
              (lower price low, higher momentum low) and turned Fast &gt; Signal &gt; Slow. Daily chart only.
            </DialogDescription>
          </DialogHeader>
          <div className="mb-4 space-y-1 rounded-xl bg-muted/60 p-3 text-sm">
            <p><b>Small quantity (33%) only</b> — the main trend is still down. Stop = the panic low, targets 1:3 and 1:5.</p>
            <p className="text-muted-foreground">{REV_TEST}</p>
            <p className="text-muted-foreground">“New” = signal in the last 5 trading days. Older signals stay for 20 days to show the result.{r.builtAt && ` Scanned ${r.builtAt}.`}</p>
          </div>
          {!r.ready ? (
            <p className="text-sm text-muted-foreground">{waiting ? 'Scanning…' : 'No result yet — it comes with the next Part 2 daily scan.'}</p>
          ) : !r.rows.length ? (
            <p className="text-sm text-muted-foreground">No stock in the last 20 trading days.</p>
          ) : (
            <Table className="[&_td]:px-2 [&_th]:px-2">
              <THead>
                <TR>
                  <TH>Stock</TH><TH>Signal</TH><TH className="text-right">Buy ≈</TH><TH className="text-right">Stop (panic low)</TH>
                  <TH className="text-right">1:3</TH><TH className="text-right">1:5</TH><TH className="text-right">Now</TH><TH>Status</TH>
                </TR>
              </THead>
              <TBody>
                {r.rows.map((x) => {
                  const st = x.fresh && x.status === 'open' ? { label: 'New', tone: 'butter' } : REV_STATUS[x.status] || REV_STATUS.open
                  return (
                    <TR key={x.symbol}>
                      <TD>
                        <span className="flex items-center"><b>{x.symbol}</b><TvLink name={x.symbol} tf="daily" /></span>
                        <span className="block max-w-56 truncate text-xs text-muted-foreground">{x.company}</span>
                      </TD>
                      <TD className="tabular-nums">{day(x.date)}<span className="block text-xs text-muted-foreground">{x.ago === 0 ? 'last closed day' : `${x.ago} day${x.ago === 1 ? '' : 's'} ago`}</span></TD>
                      <TD className="text-right tabular-nums">{rs(x.price)}</TD>
                      <TD className="text-right tabular-nums"><span className="text-danger">{rs(x.stop)}</span><span className="block text-xs text-muted-foreground">−{fmtIn(x.risk_pct, 1)}%</span></TD>
                      <TD className="text-right tabular-nums text-success">{rs(x.t3)}</TD>
                      <TD className="text-right tabular-nums text-success">{rs(x.t5)}</TD>
                      <TD className="text-right tabular-nums">{rs(x.last)}<span className={cn('block text-xs', x.move_pct >= 0 ? 'text-success' : 'text-danger')}>{x.move_pct >= 0 ? '+' : ''}{fmtIn(x.move_pct, 1)}%</span></TD>
                      <TD><Badge variant={st.tone}>{st.label}</Badge>{x.closed_on && x.status !== 'open' && <span className="block text-xs text-muted-foreground">{day(x.closed_on)}</span>}</TD>
                    </TR>
                  )
                })}
              </TBody>
            </Table>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

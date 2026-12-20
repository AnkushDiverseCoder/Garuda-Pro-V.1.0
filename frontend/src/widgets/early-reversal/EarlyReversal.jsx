import { useState } from 'react'
import { ChevronDown, FlaskConical, Loader2, Plus, RefreshCw, RotateCcw, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button, Card, SearchInput, Select, Skeleton } from '@/components/ui'
import { CapitalBox, MyStockDialog, ScanScopeBar, TvLink, TvWatchlist, fmtIn } from '@/components/common'
import { inN500, sharesFor, useCapital } from '@/hooks/useEntryScan'
import { REV_FILTERS, REV_TEST, revStatus, useEarlyReversal } from '@/hooks/useEarlyReversal'
import { PRICE_TAGS, tvName } from '@/hooks/useQualityList'

/* My Analysis → Part 2 choice ② "Early Reversal" (owner, 20 Dec 2026; ON TRIAL).
   Same screen system as the Trend Pullback scan: stock list, capital, scan, filters, rows.
   Delete this folder, hooks/useEarlyReversal.js and backend/reversal_scan.py to remove it. */
const rs = (v, d = 2) => (v == null ? '—' : `₹${fmtIn(v, d)}`)
const day = (t) => (t ? new Date(`${t.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }) : '—')
const ago = (n) => (n === 0 ? 'last closed day' : `${n} day${n === 1 ? '' : 's'} ago`)

function Row({ x, open, onToggle, star, onStar, onBought }) {
  const a = x.rev
  const s = revStatus(a)
  const [cap] = useCapital()
  const sh = sharesFor(a, cap, null)
  const live = a.status === 'open'
  return (
    <div className={cn('rounded-2xl border border-border/70 bg-card', open && 'ring-1 ring-ring/40')}>
      <div className="flex items-start">
        <button type="button" onClick={onStar} aria-pressed={star} title={star ? 'Remove from my stars' : 'Add to my stars'}
          aria-label={`${star ? 'Remove' : 'Add'} ${x.symbol} ${star ? 'from' : 'to'} my stars`}
          className="mt-3 ml-2 rounded-full p-2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Star className={cn('size-4', star && 'fill-primary text-foreground')} />
        </button>
        <button type="button" onClick={onToggle} aria-expanded={open}
          className="flex min-w-0 flex-1 flex-col gap-2 p-3 text-left focus-visible:outline-none sm:flex-row sm:items-center">
          <span className="min-w-0 sm:w-56 sm:shrink-0">
            <span className="flex items-center gap-2"><b className="truncate">{x.symbol}</b><TvLink name={x.symbol} tf="daily" /></span>
            <span className="block truncate text-xs text-muted-foreground">{x.company}</span>
            <span className="mt-1 flex flex-wrap gap-1">
              {inN500(x) && <Badge variant="muted">NIFTY 500</Badge>}
              {x.ipo && <Badge variant="ink">IPO</Badge>}
              {x.grade && x.grade !== 'investable' && <Badge variant={x.grade === 'watch' ? 'butter' : 'danger'}>{x.grade === 'watch' ? 'Watchlist' : 'Avoid'}</Badge>}
            </span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="flex flex-wrap items-center gap-1.5">
              <Badge variant={s.tone}>{s.label}{a.closed_on && !live ? ` · ${day(a.closed_on)}` : ''}</Badge>
              <span className="text-xs text-muted-foreground">Signal {day(a.date)} · {ago(a.ago)}</span>
              {x.price_tag && PRICE_TAGS[x.price_tag] && <Badge variant={PRICE_TAGS[x.price_tag].tone}>{PRICE_TAGS[x.price_tag].label}</Badge>}
            </span>
            <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
              <span>Buy ≈ <b>{rs(a.price)}</b></span>
              <span>Stop <b className="text-danger">{rs(a.stop)}</b> <span className="text-muted-foreground">(−{fmtIn(a.risk_pct, 1)}%)</span></span>
              <span>1:3 <b className="text-success">{rs(a.t3)}</b></span>
              <span>1:5 <b className="text-success">{rs(a.t5)}</b></span>
              <span>Qty <b>33%</b></span>
              {sh && live && <span>Buy <b>{fmtIn(sh.shares, 0)} shares</b> <span className="text-muted-foreground">(≈ {rs(sh.money, 0)})</span> · <span className="whitespace-nowrap">loss if stop hits <b className="text-danger">{rs(sh.loss, 0)}</b></span></span>}
            </span>
          </span>
          <span className="flex items-center gap-3 sm:justify-end">
            <span className="text-right tabular-nums"><b>{rs(a.last)}</b>
              <span className={cn('block text-xs', a.move_pct >= 0 ? 'text-success' : 'text-danger')}>{a.move_pct >= 0 ? '+' : ''}{fmtIn(a.move_pct, 1)}% · {day(a.as_of)}</span></span>
            <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
          </span>
        </button>
      </div>
      {open && (
        <div className="space-y-2 border-t border-border/60 p-3 text-sm sm:pl-12">
          <p><b>1st low (oversold):</b> {day(a.low1_date)} — Fast {fmtIn(a.low1_red, 1)} (25 or below).</p>
          <p><b>2nd low (divergence):</b> {day(a.low2_date)} — the price went lower, but Fast held higher at {fmtIn(a.low2_red, 1)}.</p>
          <p><b>Signal:</b> {day(a.date)} — Fast came out of the zone and Fast &gt; Signal &gt; Slow, while the close {rs(a.price)} was still below the 200 EMA {rs(a.kiss_line)}.</p>
          <div className="rounded-xl bg-muted/60 p-2.5">
            <p className="text-muted-foreground">Stop = the panic low {rs(a.stop)} (lowest low from the 1st low to the signal). Targets 1:3 {rs(a.t3)} · 1:5 {rs(a.t5)}. Small quantity (33%) — the main trend is still down.</p>
            {live ? (
              <Button size="sm" className="mt-2" onClick={() => onBought({ symbol: x.symbol, pair: 'rev', kind: 'reversal', buy_date: a.date, price: a.price, stop: a.stop })}><Plus />I bought this</Button>
            ) : <p className="mt-1"><b>{s.label}</b>{a.closed_on ? ` on ${day(a.closed_on)}` : ''}.</p>}
          </div>
        </div>
      )}
    </div>
  )
}

export function EarlyReversal({ className }) {
  const [f, setF] = useState({ status: 'new', q: '', price: '' })
  const r = useEarlyReversal(f)
  const { scan, scope, base, isStar, toggle } = r
  const [open, setOpen] = useState(null)
  const [bought, setBought] = useState(null)
  const set = (k) => (v) => setF((o) => ({ ...o, [k]: v }))

  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><RotateCcw className="size-5" />Early Reversal scan</h3>
        <Badge variant="sand" className="gap-1"><FlaskConical className="size-3" />On trial</Badge>
        <span className="text-xs text-muted-foreground">buy a strong stock that is still falling, when the daily chart shows a turn · small quantity only</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ScanScopeBar b={r} onChange={() => setOpen(null)} className="basis-full" />
        <CapitalBox />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">Daily chart, scanned once a day after the close together with the Trend Pullback scan. Stop = the panic low, targets 1:3 and 1:5, quantity 33%. <b>{REV_TEST}</b></p>

      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-sm">
        <span className="mr-auto">
          {scan.building ? `Scanning ${scan.done} of ${scan.total || '…'}…`
            : !r.ready && scan.builtAt ? `Last scan ${scan.builtAt} IST ran before Early Reversal was added — press Scan now.`
            : scan.builtAt ? `Last scan ${scan.builtAt} IST · ${base.length} ${r.what}` : 'Not scanned yet.'}
        </span>
        <Button variant="outline" size="sm" onClick={scan.scan} disabled={scan.building}>
          {scan.building ? <Loader2 className="animate-spin" /> : <RefreshCw />}Scan now
        </Button>
      </div>
      {(scan.note || scan.error) && <p className="mt-2 text-sm text-warning">{scan.note || scan.error}</p>}

      <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Status">
        {REV_FILTERS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={f.status === k} type="button" onClick={() => set('status')(k)}
            className={cn('rounded-full border px-3 py-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              f.status === k ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:bg-muted/60')}>
            {label} <span className="tabular-nums opacity-70">{r.counts[k] ?? 0}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">“New” = signal in the last 5 trading days and still running. A signal stays on the list for 20 trading days to show whether the target or the stop was hit.</p>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <SearchInput wrapperClassName="w-full min-w-0 flex-1 sm:basis-64" className="bg-muted/60" placeholder="Search company or symbol"
          value={f.q} onChange={(e) => set('q')(e.target.value)} aria-label="Search company or symbol" />
        <Select aria-label="Price tag" value={f.price} onChange={(e) => set('price')(e.target.value)} className="w-full sm:w-auto">
          <option value="">Any price tag</option>
          {Object.entries(PRICE_TAGS).map(([k, t]) => <option key={k} value={k}>Only {t.label}</option>)}
        </Select>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-xs text-muted-foreground">{r.shown.length} stock{r.shown.length === 1 ? '' : 's'}</p>
        {!!r.shown.length && <TvWatchlist small names={r.shown.map((x) => tvName(x.symbol))} file={`Garuda Part2 Early Reversal ${scope === 'stars' ? 'My stars' : scope === 'ipo' ? 'Strong IPOs' : 'Strong NIFTY 500'} ${REV_FILTERS.find((y) => y[0] === f.status)[1]}`} />}
      </div>

      {!!r.young.length && (
        <p className="mt-2 rounded-xl bg-info-soft/60 px-3 py-2 text-xs text-info">
          Too new for Early Reversal ({r.young.length}): {r.young.slice(0, 12).map((x) => x.symbol).join(', ')}{r.young.length > 12 ? ' …' : ''} — not enough candles yet (it needs about one year of daily candles).
        </p>
      )}
      <div className="mt-3 space-y-2">
        {!scan.rows.length && (scan.state === 'loading' || scan.building) && <Skeleton className="h-48 w-full rounded-2xl" />}
        {r.ready && !r.shown.length && <p className="rounded-2xl bg-muted/60 p-6 text-center text-sm text-muted-foreground">No stock in this group right now.</p>}
        {r.shown.map((x) => (
          <Row key={x.symbol} x={x} open={open === x.symbol} onToggle={() => setOpen(open === x.symbol ? null : x.symbol)}
            star={isStar(x.symbol)} onStar={() => toggle(x.symbol)} onBought={setBought} />
        ))}
      </div>

      <MyStockDialog open={!!bought} onOpenChange={(o) => !o && setBought(null)} start={bought}
        onSaved={() => document.getElementById('part3')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />

      <details className="mt-4 rounded-2xl bg-muted/60 p-3 text-sm">
        <summary className="cursor-pointer font-semibold">The rules used</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li><b>Momentum lines</b> (daily): Fast = RSI (9), Signal = its 3-period EMA, Slow = its 21-period WMA.</li>
          <li><b>1. Oversold:</b> Fast touches 25 or below — the 1st low.</li>
          <li><b>2. Bullish divergence:</b> a 2nd Fast low 5–40 days later, with a lower price low but a Fast low at least 2 points higher, still below 50.</li>
          <li><b>3. Out of the zone:</b> within 10 days of the 2nd low, Fast is above 25 and Fast &gt; Signal &gt; Slow — the signal day.</li>
          <li><b>4. Price still falling:</b> the signal close is below the 200 EMA. (The same signal above the 200 EMA tested much weaker.)</li>
          <li><b>Trade:</b> buy ≈ the signal close; stop = the panic low (lowest low from the 1st low to the signal; skipped if more than 35% away); targets 1:3 and 1:5; 33% quantity. The weekly chart tested weak, so it is not used.</li>
        </ul>
      </details>
    </Card>
  )
}

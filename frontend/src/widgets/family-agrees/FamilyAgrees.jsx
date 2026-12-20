import { useState } from 'react'
import { ChevronDown, FlaskConical, Plus, Star, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button, Card, SearchInput, Select, Skeleton } from '@/components/ui'
import { CapitalBox, FilterChips, MyStockDialog, ScanNowBar, ScanScopeBar, TvLink, TvWatchlist, fmtIn } from '@/components/common'
import { inN500, sharesFor, useCapital } from '@/hooks/useEntryScan'
import { GFS_FILTERS, GFS_STATE, GFS_TRACK, gfsTestLine, useFamily, useGfsRsi, zone } from '@/hooks/useFamily'
import { PRICE_TAGS, tvName } from '@/hooks/useQualityList'

/* My Analysis → Part 2 choice ③ "Family Agrees" (owner, 20 Dec 2026; ON TRIAL).
   Same screen system as the other Part 2 scans. RSI 9 (default) or 14 — a setting on this device.
   Delete this folder, hooks/useFamily.js and backend/family_scan.py to remove it. */
const rs = (v, d = 2) => (v == null ? '—' : `₹${fmtIn(v, d)}`)
const day = (t) => (t ? new Date(`${t.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }) : '—')
const ago = (n) => (n === 0 ? 'last closed day' : `${n} day${n === 1 ? '' : 's'} ago`)
const KIND = { dip: 'Dip buy', mom: 'Momentum buy' }

function Chip({ who, v, title }) {
  const z = zone(v)
  return <Badge variant={z.tone} title={title} className="tabular-nums">{who} {v == null ? '—' : fmtIn(v, 1)}</Badge>
}

function Row({ x, n, open, onToggle, star, onStar, onBought }) {
  const g = x.g
  const s = GFS_STATE[g.state] || GFS_STATE.wait
  const e = g.entry
  const [cap] = useCapital()
  const live = e && e.status === 'open'
  const sh = live ? sharesFor(e, cap, null) : null
  const showPlan = live && (g.state === 'dip' || g.state === 'mom' || g.state === 'running' || g.state === 'ready')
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
              <Badge variant={s.tone} title={s.text}>{s.label}</Badge>
              <Chip who="Grandfather" v={g.gf} title={`Monthly RSI ${n} (closed month ${day(g.gf_date)})`} />
              <Chip who="Father" v={g.f} title={`Weekly RSI ${n} (closed week ${day(g.f_date)})`} />
              <Chip who="Son" v={g.son} title={`Daily RSI ${n} (${day(g.as_of)}), day before ${fmtIn(g.son_prev, 1)}`} />
              {x.price_tag && PRICE_TAGS[x.price_tag] && <Badge variant={PRICE_TAGS[x.price_tag].tone}>{PRICE_TAGS[x.price_tag].label}</Badge>}
            </span>
            {showPlan && (
              <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
                <span>{KIND[e.kind]} · {day(e.date)} ({ago(e.ago)})</span>
                <span>Buy ≈ <b>{rs(e.price)}</b></span>
                <span>Stop <b className="text-danger">{rs(e.stop)}</b> <span className="text-muted-foreground">(−{fmtIn(e.risk_pct, 1)}%)</span></span>
                <span>Qty <b>Full</b></span>
                {sh && <span>Buy <b>{fmtIn(sh.shares, 0)} shares</b> <span className="text-muted-foreground">(≈ {rs(sh.money, 0)})</span> · <span className="whitespace-nowrap">loss if stop hits <b className="text-danger">{rs(sh.loss, 0)}</b></span></span>}
              </span>
            )}
          </span>
          <span className="flex items-center gap-3 sm:justify-end">
            <span className="text-right tabular-nums"><b>{rs(g.last)}</b><span className="block text-xs text-muted-foreground">{day(g.as_of)}</span></span>
            <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
          </span>
        </button>
      </div>
      {open && (
        <div className="space-y-2 border-t border-border/60 p-3 text-sm sm:pl-12">
          <p><b>Grandfather</b> (monthly RSI {n}, closed month {day(g.gf_date)}): {fmtIn(g.gf, 1)} — {zone(g.gf).word}.</p>
          <p><b>Father</b> (weekly RSI {n}, closed week {day(g.f_date)}): {fmtIn(g.f, 1)} — {zone(g.f).word}.</p>
          <p><b>Son</b> (daily RSI {n}, {day(g.as_of)}): {fmtIn(g.son, 1)} (day before {fmtIn(g.son_prev, 1)}) → {s.text}</p>
          {e ? (
            <div className="rounded-xl bg-muted/60 p-2.5">
              <p className="font-semibold">Last signal: {KIND[e.kind]} on {day(e.date)} at {rs(e.price)}</p>
              <p className="text-muted-foreground">
                Stop = lowest low of the last 10 days {rs(e.stop)} (−{fmtIn(e.risk_pct, 1)}%). Exit when the stop is hit or the closed week&apos;s RSI falls below 60.
                1:3 {rs(e.t3)} · 1:5 {rs(e.t5)} are information only — selling there lowered profit in the test.
              </p>
              {live ? (
                <>
                  <p className="mt-1">Trade still open{e.hit3 && <>, <b className="text-success">1:3 reached {day(e.hit3)}</b></>}.</p>
                  <Button size="sm" className="mt-2" onClick={() => onBought({ symbol: x.symbol, pair: 'gfs', kind: e.kind, rsi: n, buy_date: e.date, price: e.price, stop: e.stop })}><Plus />I bought this</Button>
                </>
              ) : <p className="mt-1"><b>{GFS_TRACK[e.status]?.label}</b> on {day(e.closed_on)}{e.exit_price ? ` at ${rs(e.exit_price)}` : ''} ({e.r > 0 ? '+' : ''}{fmtIn(e.r, 2)}R).</p>}
            </div>
          ) : <p className="text-muted-foreground">No signal with the family agreeing in the last 6 months.</p>}
        </div>
      )}
    </div>
  )
}

export function FamilyAgrees({ className }) {
  const [f, setF] = useState({ status: 'buy', q: '', price: '' })
  const r = useFamily(f)
  const [rsi, setRsi] = useGfsRsi()
  const { scan, scope, base, isStar, toggle } = r
  const [open, setOpen] = useState(null)
  const [bought, setBought] = useState(null)
  const set = (k) => (v) => setF((o) => ({ ...o, [k]: v }))

  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Users className="size-5" />Family Agrees scan</h3>
        <Badge variant="sand" className="gap-1"><FlaskConical className="size-3" />On trial</Badge>
        <span className="text-xs text-muted-foreground">Grandfather (monthly) and Father (weekly) strong, the Son (daily) gives the entry</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <ScanScopeBar b={r} onChange={() => setOpen(null)} className="basis-full" />
        <div role="tablist" aria-label="RSI setting" className="flex rounded-full bg-muted p-0.5">
          {[[9, 'RSI 9 (default)'], [14, 'RSI 14']].map(([k, label]) => (
            <button key={k} role="tab" aria-selected={rsi === k} type="button" onClick={() => { setRsi(k); setOpen(null) }}
              className={cn('rounded-full px-3.5 py-1 text-sm font-semibold', rsi === k ? 'bg-card shadow-sm' : 'text-muted-foreground')}>{label}</button>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">Saved on this device. Both were tested; RSI 9 is the same Fast line as the other scans.</span>
        <CapitalBox />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">Daily, scanned once a day after the close with the other Part 2 scans. Closed month and closed week only. Full quantity. <b>{gfsTestLine(rsi)}</b></p>

      <ScanNowBar scan={scan} text={!r.ready && scan.builtAt ? `Last scan ${scan.builtAt} IST ran before Family Agrees was added — press Scan now.`
        : scan.builtAt ? `Last scan ${scan.builtAt} IST · ${base.length} ${r.what}` : 'Not scanned yet.'} />

      <FilterChips items={GFS_FILTERS} value={f.status} onChange={set('status')} counts={r.counts} />
      <p className="mt-2 text-xs text-muted-foreground">“Buy” = a dip buy or momentum buy in the last 5 trading days, trade still open. Chips: green = 60 or above (bull), red = below 40 (bear), grey = undecided.</p>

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
        {!!r.shown.length && <TvWatchlist small names={r.shown.map((x) => tvName(x.symbol))} file={`Garuda Part2 Family Agrees RSI${rsi} ${scope === 'stars' ? 'My stars' : scope === 'ipo' ? 'Strong IPOs' : 'Strong NIFTY 500'} ${GFS_FILTERS.find((y) => y[0] === f.status)[1]}`} />}
      </div>

      {!!r.young.length && (
        <p className="mt-2 rounded-xl bg-info-soft/60 px-3 py-2 text-xs text-info">
          Too new for Family Agrees ({r.young.length}): {r.young.slice(0, 12).map((x) => x.symbol).join(', ')}{r.young.length > 12 ? ' …' : ''} — the Grandfather needs about {rsi + 2} closed months of trading.
        </p>
      )}
      <div className="mt-3 space-y-2">
        {!scan.rows.length && (scan.state === 'loading' || scan.building) && <Skeleton className="h-48 w-full rounded-2xl" />}
        {r.ready && !r.shown.length && <p className="rounded-2xl bg-muted/60 p-6 text-center text-sm text-muted-foreground">No stock in this group right now.</p>}
        {r.shown.map((x) => (
          <Row key={x.symbol} x={x} n={rsi} open={open === x.symbol} onToggle={() => setOpen(open === x.symbol ? null : x.symbol)}
            star={isStar(x.symbol)} onStar={() => toggle(x.symbol)} onBought={setBought} />
        ))}
      </div>

      <MyStockDialog open={!!bought} onOpenChange={(o) => !o && setBought(null)} start={bought}
        onSaved={() => document.getElementById('part3')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />

      <details className="mt-4 rounded-2xl bg-muted/60 p-3 text-sm">
        <summary className="cursor-pointer font-semibold">The rules used</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li><b>The family:</b> Grandfather = monthly RSI, Father = weekly RSI, Son = daily RSI ({rsi}). The Grandfather and the Father use the last <b>closed</b> month and week, so a signal never disappears.</li>
          <li><b>1. The family agrees:</b> Grandfather 60 or above and Father 60 or above.</li>
          <li><b>2a. Dip buy (best):</b> the Son fell to 45 or below in the last 10 days and closes back above 45.</li>
          <li><b>2b. Momentum buy:</b> the Son crosses above 60.</li>
          <li><b>3. Stop:</b> the lowest low of the last 10 days (skipped if more than 35% away). Full quantity.</li>
          <li><b>4. Exit:</b> the stop is hit, or the closed week&apos;s RSI falls below 60. 1:3 and 1:5 are information only.</li>
          <li><b>Avoid:</b> all three below 40 — do not buy; it is not a short signal. Stocks only — the test found no edge on NIFTY or Bank NIFTY.</li>
          <li>About 7 trades in 10 end at the stop with a small loss; the profit comes from the few that run for weeks. Always place the stop.</li>
        </ul>
      </details>
    </Card>
  )
}

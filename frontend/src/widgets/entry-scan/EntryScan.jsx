import { useEffect, useMemo, useState } from 'react'
import { ChevronDown, Crosshair, FlaskConical, Loader2, Plus, RefreshCw, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button, Card, SearchInput, Select, Skeleton } from '@/components/ui'
import { MyStockDialog, TvLink, TvWatchlist, fmtIn } from '@/components/common'
import { ENTRY_PAIRS, HTF, KINDS, STATUS, TRACK, entryCounts, filterEntry, qtyNow, sharesFor, testLine, tooNew, useCapital, useEntryScan, RISK_PCT } from '@/hooks/useEntryScan'
import { PRICE_TAGS, tvName, useAnalysisStars, useIpoPeriod } from '@/hooks/useQualityList'

/* My Analysis → Part 2 entry scan (momentum method, ON TRIAL from 13 Dec 2026).
   One widget for all three timeframe pairs; each pair is a config row in useEntryScan.
   Delete this folder (and the hook) to remove Part 2. */
const FILTERS = [['entry', 'Entry'], ['ready', 'Get ready'], ['wait', 'Wait'], ['exit', 'Exit'], ['all', 'All']]
const rs = (v, d = 2) => (v == null ? '—' : `₹${fmtIn(v, d)}`)
const day = (t) => {
  if (!t) return '—'
  const d = new Date(t.length > 10 ? t : `${t}T00:00:00`)
  const s = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })
  return t.length > 10 ? `${s} ${t.slice(11, 16)}` : s
}
const lines = (l) => (l ? `Fast ${fmtIn(l.R, 1)} · Signal ${fmtIn(l.G, 1)} · Slow ${fmtIn(l.B, 1)}` : '—')
const TREND = { BULLISH: 'up', BEARISH: 'down', MIXED: 'mixed' }

function Plan({ e, cfg, market }) {
  const [cap] = useCapital()
  const sh = sharesFor(e, cap, market)
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
      <span>Buy ≈ <b>{rs(e.price)}</b></span>
      <span>Stop <b className="text-danger">{rs(e.stop)}</b> <span className="text-muted-foreground">(−{fmtIn(e.risk_pct, 1)}%)</span></span>
      <span>1:3 <b className="text-success">{rs(e.t3)}</b></span>
      <span>1:5 <b className="text-success">{rs(e.t5)}</b></span>
      <span>Qty <b className={cn(market?.half && 'text-danger')}>{qtyNow(e.qty, market)}</b></span>
      {sh && <span>Buy <b>{fmtIn(sh.shares, 0)} shares</b> <span className="text-muted-foreground">(≈ {rs(sh.money, 0)})</span> · <span className="whitespace-nowrap">loss if stop hits <b className="text-danger">{rs(sh.loss, 0)}</b></span></span>}
      <span className="text-muted-foreground">{day(e.date)} · {e.ago === 0 ? 'last closed ' + cfg.unit : `${e.ago} ${cfg.unit}${e.ago === 1 ? '' : 's'} ago`}</span>
    </div>
  )
}

/* the person's trading capital, typed once — turns every plan into a number of shares */
function CapitalBox() {
  const [cap, setCap] = useCapital()
  const [v, setV] = useState(cap ? String(cap) : '')
  return (
    <label className="flex basis-full flex-wrap items-center gap-2 text-sm">
      <b>My trading capital ₹</b>
      <input value={v} type="number" min="0" step="10000" placeholder="e.g. 1500000" aria-label="My trading capital"
        onChange={(ev) => setV(ev.target.value)} onBlur={() => setCap(v)} onKeyDown={(ev) => ev.key === 'Enter' && setCap(v)}
        className="h-9 w-40 rounded-xl border border-input bg-card px-3 text-sm font-semibold tabular-nums shadow-soft" />
      <span className="text-muted-foreground">
        {cap ? `Each plan risks ${RISK_PCT}% = ${rs(cap * RISK_PCT / 100, 0)} — the shares are worked out for you. Saved on this device only.`
          : `Type it once — each plan will then show how many shares to buy so a stop loses only ${RISK_PCT}%.`}
      </span>
    </label>
  )
}

/* Fibonacci information line (owner, 18 Dec 2026) — information only, never a rule. */
function FibLine({ f, cfg }) {
  if (f === undefined) return <p className="text-muted-foreground"><b>Fibonacci:</b> appears after the next scan.</p>
  if (!f) return <p className="text-muted-foreground"><b>Fibonacci:</b> no rise yet — the price is at its lowest point of the last 60 {cfg.unit}s.</p>
  return (
    <div className="rounded-xl bg-muted/60 p-2.5">
      <p><b>Fibonacci</b> <span className="text-muted-foreground">(latest rise {rs(f.low)} on {day(f.low_date)} → {rs(f.high)} on {day(f.high_date)})</span></p>
      <p className="tabular-nums">Dip zones: 38.2% <b>{rs(f.r382)}</b> · 50% <b>{rs(f.r50)}</b> · 61.8% <b>{rs(f.r618)}</b>
        {' '}· Above: 127.2% <b>{rs(f.e1272)}</b> · 161.8% <b>{rs(f.e1618)}</b></p>
      <p className="text-muted-foreground">
        {f.at_high ? 'The price is at the top of this rise now — the levels above are the next places it may pause.'
          : <>Since the top it dipped to {rs(f.dip)} = <b>{fmtIn(f.dip_pct, 0)}%</b> of the rise.</>}
        {' '}Information only — in the test the depth of the dip did not change the result in a steady way.
      </p>
    </div>
  )
}

/* a row belongs to the NIFTY 500 list (older scans have no n500 flag: then "not from the IPO list") */
const inN500 = (x) => (x.n500 ?? !x.ipo)

function Row({ x, cfg, market, open, onToggle, star, onStar, onBought }) {
  const a = x[cfg.key]
  const s = STATUS[a.status] || STATUS.no_trade
  const h = HTF[a.htf] || HTF.none
  const tr = a.track && TRACK[a.track.status]
  const showPlan = a.entry && a.track?.status === 'open'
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
            <span className="flex items-center gap-2"><b className="truncate">{x.symbol}</b><TvLink name={x.symbol} tf={cfg.tvTf} /></span>
            <span className="block truncate text-xs text-muted-foreground">{x.company}</span>
            <span className="mt-1 flex flex-wrap gap-1">
              {inN500(x) && <Badge variant="muted" title="In the NIFTY 500 list">NIFTY 500</Badge>}
              {x.ipo && <Badge variant="ink" title="In the IPO list">IPO{x.listed ? ` · listed ${new Date(`${x.listed}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })}` : ''}</Badge>}
              {x.grade && x.grade !== 'investable' && <Badge variant={x.grade === 'watch' ? 'butter' : 'danger'} title="Grade in Part 1">{x.grade === 'watch' ? 'Watchlist' : 'Avoid'}</Badge>}
            </span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="flex flex-wrap items-center gap-1.5">
              <Badge variant={h.tone} title={h.qty}>{cfg.hi} {h.label}</Badge>
              <Badge variant={s.tone} title={s.text}>{a.status === 'entry' && a.entry ? `ENTRY · ${KINDS[a.entry.kind]?.split(' (')[0]}` : s.label}</Badge>
              {showPlan && a.entry.strong_weekly && <Badge variant="yellow" title="The week this entry came in had momentum above 80 and rising. In the test these pullbacks earned about twice as much per trade.">Strong weekly trend</Badge>}
              {x.price_tag && PRICE_TAGS[x.price_tag] &&<Badge variant={PRICE_TAGS[x.price_tag].tone}>{PRICE_TAGS[x.price_tag].label}</Badge>}
              {tr && a.track.status !== 'open' && <Badge variant={tr.tone}>Last signal: {tr.label}</Badge>}
              {a.track?.slow && <Badge variant="muted" title="Target not reached for a long time. The test showed a forced time exit lowers profit — your call.">Slow trade</Badge>}
            </span>
            {showPlan && <Plan e={a.entry} cfg={cfg} market={market} />}
          </span>
          <span className="flex items-center gap-3 sm:justify-end">
            <span className="text-right tabular-nums"><b>{rs(a.close)}</b><span className="block text-xs text-muted-foreground">{day(a.as_of)}</span></span>
            <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
          </span>
        </button>
      </div>
      {open && (
        <div className="space-y-2 border-t border-border/60 p-3 text-sm sm:pl-12">
          <p><b>{cfg.hi} momentum:</b> {h.label} — {lines(a.htf_lines)} <span className="text-muted-foreground">(closed {cfg.hi.toLowerCase()} candle {day(a.htf_lines?.date)})</span> → <b>{h.qty}</b></p>
          <p><b>{cfg.lo} momentum:</b> {lines(a.ltf_lines)} → {s.text}</p>
          <p><b>Trend filter:</b> {a.gate ? 'open' : 'closed'} — 200 EMA {rs(a.kiss_line)} (close {a.close > a.kiss_line ? 'above' : 'below'}), short-term trend {a.halftrend === 'green' ? 'up' : 'down'}. <span className="text-muted-foreground">Weekly trend: {TREND[a.weekly] || a.weekly}.</span></p>
          {a.entry ? (
            <div className="rounded-xl bg-muted/60 p-2.5">
              <p className="font-semibold">Last signal: {KINDS[a.entry.kind]} on {day(a.entry.date)} at {rs(a.entry.price)}</p>
              <p className="text-muted-foreground">
                Stop: 2nd swing low {rs(a.entry.stop_second)} · nearest swing low {rs(a.entry.stop_nearest)} → used {rs(a.entry.stop)} (−{fmtIn(a.entry.risk_pct, 1)}%).
                Targets 1:3 {rs(a.entry.t3)} · 1:5 {rs(a.entry.t5)}. Quantity: {qtyNow(a.entry.qty, market)}.
              </p>
              {testLine(cfg, a.entry.kind) && <p className="mt-1"><b>In the test, this entry type:</b> {testLine(cfg, a.entry.kind)}</p>}
              {showPlan && <Button size="sm" className="mt-2" onClick={() => onBought({ symbol: x.symbol, pair: cfg.key, kind: a.entry.kind, buy_date: a.entry.date, price: a.entry.price, stop: a.entry.stop })}><Plus />I bought this</Button>}
              {a.entry.strong_weekly && <p className="mt-1"><b>Strong weekly trend:</b> the closed week at entry had Fast momentum above 80 and the Slow line rising — in the test these entries earned about twice as much per trade.</p>}
              {a.track && (
                <p className="mt-1">
                  {a.track.status === 'open'
                    ? <>Trade still open ({a.track.held} {cfg.unit}s){a.track.hit3 && <>, <b className="text-success">1:3 reached {day(a.track.hit3)}</b></>}{a.track.trail && <> · trail the stop up to <b>{rs(a.track.trail)}</b> (newest higher swing low)</>}{a.track.slow && ' · slow trade: target not reached for a long time'}.</>
                    : <><b>{TRACK[a.track.status]?.label}</b> on {day(a.track.date)}{a.track.price ? ` at ${rs(a.track.price)}` : ''}{a.track.hit3 && ` (1:3 had been reached ${day(a.track.hit3)})`}.</>}
                </p>
              )}
            </div>
          ) : <p className="text-muted-foreground">No entry signal in the tracking window.</p>}
          <FibLine f={a.fib} cfg={cfg} />
        </div>
      )}
    </div>
  )
}

export function EntryScan({ className }) {
  const [pk, setPk] = useState('mw')
  const cfg = ENTRY_PAIRS.find((p) => p.key === pk)
  // which stocks (owner, 19 Dec 2026): Strong NIFTY 500 · Strong IPOs (Part 1's IPO period) · my stars
  const [scope, setScope] = useState('n500')
  const [from, setFrom] = useState('all')
  const shared = useEntryScan(cfg.group, '')
  const mineScan = useEntryScan(cfg.group, scope === 'stars' ? 'stars' : '')
  const scan = scope === 'stars' ? mineScan : shared
  const ipoP = useIpoPeriod()
  const { stars, isStar, toggle } = useAnalysisStars()
  const n500Rows = useMemo(() => shared.rows.filter((x) => x.n500_strong ?? inN500(x)), [shared.rows])
  const ipoRows = useMemo(() => ipoP.filter(shared.rows.filter((x) => x.ipo_strong ?? x.ipo)), [shared.rows, ipoP.period, ipoP.range.from, ipoP.range.to]) // eslint-disable-line react-hooks/exhaustive-deps
  const starFrom = { all: mineScan.rows.length, n500: mineScan.rows.filter(inN500).length, ipo: mineScan.rows.filter((x) => x.ipo).length }
  const base = useMemo(() => (scope === 'n500' ? n500Rows : scope === 'ipo' ? ipoRows
    : mineScan.rows.filter((x) => from === 'all' || (from === 'ipo' ? x.ipo : inN500(x)))), [scope, from, n500Rows, ipoRows, mineScan.rows])
  const [f, setF] = useState({ status: 'entry', q: '', price: '' })
  const starKey = stars.join(',')
  // my stars changed → the server re-scans them on the next look
  useEffect(() => { if (scope === 'stars') scan.reload({ quiet: true }) }, [starKey, scope]) // eslint-disable-line react-hooks/exhaustive-deps
  const young = useMemo(() => tooNew(base, pk), [base, pk])
  const market = scan.market || shared.market
  const what = scope === 'stars' ? `of my starred stocks${from === 'all' ? '' : from === 'ipo' ? ' (IPOs)' : ' (NIFTY 500)'}`
    : scope === 'ipo' ? `Strong IPOs (${ipoP.label.toLowerCase()})` : 'Strong NIFTY 500 companies'
  const [open, setOpen] = useState(null)
  const [bought, setBought] = useState(null)
  const set = (k) => (v) => setF((o) => ({ ...o, [k]: v }))
  const shown = useMemo(() => filterEntry(base, pk, f, stars), [base, pk, f, stars])
  const counts = useMemo(() => entryCounts(base, pk), [base, pk])

  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Crosshair className="size-5" />Entry scan</h3>
        <Badge variant="sand" className="gap-1"><FlaskConical className="size-3" />On trial</Badge>
        <span className="text-xs text-muted-foreground">momentum method · may change after the trial</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">Scan</span>
        <div role="tablist" aria-label="Which stocks" className="flex rounded-full bg-muted p-0.5">
          {[['n500', `Strong NIFTY 500 (${n500Rows.length})`], ['ipo', `Strong IPOs (${ipoRows.length})`], ['stars', `★ My stars (${stars.length})`]].map(([k, label]) => (
            <button key={k} role="tab" aria-selected={scope === k} type="button" onClick={() => { setScope(k); setOpen(null) }}
              className={cn('rounded-full px-3.5 py-1 text-sm font-semibold', scope === k ? 'bg-card shadow-sm' : 'text-muted-foreground')}>{label}</button>
          ))}
        </div>
        <span className="text-xs text-muted-foreground">
          {scope === 'stars' ? 'Only the stocks you starred in Part 1 (any grade, NIFTY 500 or IPO) — scanned with your Zerodha, seen only by you.'
            : scope === 'ipo' ? `Strong IPOs listed in the period chosen in Part 1: ${ipoP.label}. Change it in Part 1 → IPOs.`
            : 'Every Strong company of the NIFTY 500 — one scan shared by the team.'}
        </span>
        {market && (
          <p className={cn('basis-full rounded-xl px-3 py-2 text-sm', market.half ? 'bg-danger-soft' : 'bg-success-soft')}>
            <b>Market: NIFTY 50 monthly trend {market.monthly === 'up' ? 'UP' : market.monthly === 'down' ? 'DOWN' : 'MIXED'}</b>
            {' '}<span className="text-muted-foreground">({lines(market.lines)}, closed month {day(market.lines?.date)})</span>
            {' → '}{market.half ? <b className="text-danger">take HALF of the usual quantity on new entries</b> : <b>full quantity as usual</b>}.
            <span className="text-muted-foreground"> Tested 2014–2026: half quantity in a falling NIFTY month cut the worst losing stretch by 14–24% for about 5–6% less profit.</span>
          </p>
        )}
        <CapitalBox />
        {scope === 'stars' && !!mineScan.rows.length && (
          <div role="tablist" aria-label="Stars from" className="flex basis-full flex-wrap gap-2 sm:basis-auto">
            {[['all', 'All'], ['n500', 'NIFTY 500'], ['ipo', 'IPOs']].map(([k, label]) => (
              <button key={k} role="tab" aria-selected={from === k} type="button" onClick={() => { setFrom(k); setOpen(null) }}
                className={cn('rounded-full border px-3 py-1 text-xs font-semibold', from === k ? 'border-info bg-info-soft text-info' : 'border-border bg-card text-muted-foreground hover:bg-muted/60')}>
                {label} <span className="tabular-nums opacity-70">{starFrom[k]}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div role="tablist" aria-label="Timeframe" className="mt-3 flex flex-wrap gap-2">
        {ENTRY_PAIRS.map((p) => (
          <button key={p.key} role="tab" aria-selected={pk === p.key} type="button" onClick={() => { setPk(p.key); setOpen(null) }}
            className={cn('rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              pk === p.key ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:bg-muted/60')}>
            {p.label} <span className="font-normal opacity-70">{p.tf}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{cfg.note} <b>{cfg.tested}</b></p>

      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-sm">
        <span className="mr-auto">
          {scan.building ? `Scanning ${scan.done} of ${scan.total || '…'} ${scope === 'stars' ? 'of my starred stocks' : 'Strong companies (NIFTY 500 + IPOs)'}…`
            : scan.builtAt ? `Last scan ${scan.builtAt} IST · ${base.length} ${what}` : scope === 'stars' && !stars.length ? 'No stars yet — tap ☆ beside a stock in Part 1.' : 'Not scanned yet.'}
        </span>
        <Button variant="outline" size="sm" onClick={scan.scan} disabled={scan.building}>
          {scan.building ? <Loader2 className="animate-spin" /> : <RefreshCw />}Scan now
        </Button>
      </div>
      {(scan.note || scan.error) && <p className="mt-2 text-sm text-warning">{scan.note || scan.error}</p>}

      <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Status">
        {FILTERS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={f.status === k} type="button" onClick={() => set('status')(k)}
            className={cn('rounded-full border px-3 py-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              f.status === k ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:bg-muted/60')}>
            {label} <span className="tabular-nums opacity-70">{counts[k] ?? 0}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <SearchInput wrapperClassName="w-full min-w-0 flex-1 sm:basis-64" className="bg-muted/60" placeholder="Search company or symbol"
          value={f.q} onChange={(e) => set('q')(e.target.value)} aria-label="Search company or symbol" />
        <Select aria-label="Price tag" value={f.price} onChange={(e) => set('price')(e.target.value)} className="w-full sm:w-auto">
          <option value="">Any price tag</option>
          {Object.entries(PRICE_TAGS).map(([k, t]) => <option key={k} value={k}>Only {t.label}</option>)}
        </Select>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-xs text-muted-foreground">{shown.length} stock{shown.length === 1 ? '' : 's'}</p>
        {!!shown.length && <TvWatchlist small names={shown.map((x) => tvName(x.symbol))} file={`Garuda Part2 ${scope === 'stars' ? 'My stars' : scope === 'ipo' ? 'Strong IPOs' : 'Strong NIFTY 500'} ${cfg.label} ${FILTERS.find((y) => y[0] === f.status)[1]}`} />}
      </div>

      {!!young.length && (
        <p className="mt-2 rounded-xl bg-info-soft/60 px-3 py-2 text-xs text-info">
          Too new for {cfg.label} ({young.length}): {young.slice(0, 12).map((x) => x.symbol).join(', ')}{young.length > 12 ? ' …' : ''} — not enough candles yet
          (Monthly → Weekly needs about 2½ years of trading, Weekly → Daily about 30 weeks). Try a shorter timeframe.
        </p>
      )}
      <div className="mt-3 space-y-2">
        {!scan.rows.length && (scan.state === 'loading' || scan.building) && <Skeleton className="h-48 w-full rounded-2xl" />}
        {!!scan.rows.length && !shown.length && !base.length && scope === 'ipo' && <p className="rounded-2xl bg-muted/60 p-6 text-center text-sm text-muted-foreground">No Strong IPO in this period — pick a longer period in Part 1 → IPOs.</p>}
        {!!base.length && !shown.length && <p className="rounded-2xl bg-muted/60 p-6 text-center text-sm text-muted-foreground">No stock in this group right now.</p>}
        {shown.map((x) => (
          <Row key={x.symbol} x={x} cfg={cfg} market={market} open={open === x.symbol} onToggle={() => setOpen(open === x.symbol ? null : x.symbol)}
            star={isStar(x.symbol)} onStar={() => toggle(x.symbol)} onBought={setBought} />
        ))}
      </div>

      <MyStockDialog open={!!bought} onOpenChange={(o) => !o && setBought(null)} start={bought}
        onSaved={() => document.getElementById('part3')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />

      <details className="mt-4 rounded-2xl bg-muted/60 p-3 text-sm">
        <summary className="cursor-pointer font-semibold">The rules used</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          <li><b>Momentum lines:</b> Fast = RSI (9), Signal = its 3-period EMA, Slow = its 21-period WMA. <b>Higher timeframe</b> (closed candle): Fast &gt; Signal &gt; Slow below 50 = STARTED → 33% quantity; all three above 50 = CONFIRMED → full quantity; otherwise no trade.</li>
          <li><b>Market:</b> while the NIFTY 50 monthly lines are bearish (Fast &lt; Signal &lt; Slow, closed month), take half of that quantity — full becomes 50%, 33% becomes 16%.</li>
          <li><b>Pullback buy:</b> higher CONFIRMED; lower momentum dipped (Fast &lt; Signal &lt; Slow) while staying above 50, then turned back to Fast &gt; Signal &gt; Slow.</li>
          <li><b>Aggressive entry:</b> higher CONFIRMED; lower momentum turned to Fast &gt; Signal &gt; Slow below 50. <b>Small entry:</b> higher only STARTED.</li>
          <li><b>Strong weekly trend</b> (Weekly → Daily only): the entry came while the last closed week had Fast above 80 and the Slow line rising. Information only — the rules do not change.</li>
          <li><b>Trend filter:</b> close above the 200 EMA, or the short-term trend up. An entry counts up to 5 candles after the turn.</li>
          <li><b>Stop:</b> 2nd swing low (nearest if the 2nd is more than 35% away). <b>Targets</b> 1:3 and 1:5 — trail with each new higher swing low.</li>
          <li><b>Exit:</b> stop hit, higher momentum Fast and Signal both fall below 50 (a turn down that stays above 50 is only a rest — hold), or the weekly trend turns down. If the trade started with the higher lines below 50, it exits on Fast &lt; Signal &lt; Slow until they have been above 50. A dip that goes below 50 but turns above 50 is not an entry (no edge in the test).</li>
        </ul>
      </details>
    </Card>
  )
}

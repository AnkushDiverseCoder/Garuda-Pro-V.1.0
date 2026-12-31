import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, BookOpen, Pencil, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Badge, Button, Card, ColumnBars, MomentumLines, ShareStack, PayoffChart, PriceChart, RangeBar, Skeleton, TradeLadder } from '@/components/ui'
import { ActionBoard, MyStockDialog, OptionLegDialog, SignedNum, TvLink, fmtIn } from '@/components/common'
import { HTF_WORDS, STEPS, dayText, deleteLeg, holdFacts, pairOf, stepNotes, useCompanyInfo, useCompanyMore, useMyStock, useStockChart, useStockOptions } from '@/hooks/useMyStocks'
import { actionBoard } from '@/hooks/useActionBoard'

/* My Analysis → Part 3: one bought stock — next step with Why and Learn, the trade plan,
   momentum, Fibonacci (information), Part 1 facts and the step history (owner, 18 Dec 2026). */
const rs = (v, d = 2) => (v == null ? '—' : `₹${fmtIn(v, d)}`)
const lines = (l) => (l ? `Fast ${fmtIn(l.R, 1)} · Signal ${fmtIn(l.G, 1)} · Slow ${l.B == null ? '— (needs more history)' : fmtIn(l.B, 1)}` : '—')
const GRADE = { investable: ['Strong company', 'success'], watch: ['Watchlist', 'butter'], avoid: ['Avoid', 'danger'] }
const TAG = { discount: 'Discount', fair: 'Fair price', expensive: 'Expensive' }

const cr = (v) => (v == null ? '—' : v >= 1e5 ? `₹${fmtIn(v / 1e5, 2)} lakh Cr` : `₹${fmtIn(v, 0)} Cr`)
const pct = (v) => (v == null ? '' : `${v >= 0 ? '+' : '−'}${fmtIn(Math.abs(v), 1)}%`)

/* light line beside the name: sector · industry · size · LTP · market cap · PE */
function CompanyLine({ info, ltp }) {
  if (!info) return null
  const bits = [info.sector, info.industry, info.size].filter(Boolean)
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-normal text-muted-foreground">
      {bits.length > 0 && <span>{bits.join(' · ')}</span>}
      <span className="tabular-nums">LTP <b className="text-foreground">{rs(ltp ?? info.price)}</b></span>
      {info.mcap_cr != null && <span className="tabular-nums">M.Cap {cr(info.mcap_cr)}</span>}
      {info.pe != null && <span className="tabular-nums">PE {fmtIn(info.pe, 1)}</span>}
    </span>
  )
}

/* board meetings + corporate actions + a few numbers */
function CompanyBox({ info }) {
  if (!info) return null
  const next = [...(info.board_next || []).map((b) => ({ d: b.date, t: `Board meeting — ${b.purpose}`, x: b.text })),
    ...(info.actions_next || []).map((a) => ({ d: a.ex_date, t: `${a.what} (ex-date)` }))].sort((a, b) => a.d.localeCompare(b.d))
  return (
    <Box title="Company details">
      <p className="text-xs font-medium text-muted-foreground">52-week range · {pct(info.from_high)} from the high, {pct(info.from_low)} from the low</p>
      <RangeBar low={info.low52} high={info.high52} value={info.price} lowLabel="52w low" highLabel="52w high" />
      <p className="tabular-nums">
        {[info.pb != null && `Price / book ${fmtIn(info.pb, 1)}`, info.roe != null && `ROE ${fmtIn(info.roe, 1)}%`, info.de != null && `Debt / equity ${fmtIn(info.de, 2)}`].filter(Boolean).join(' · ') || '—'}
      </p>
      <p className="pt-1 font-medium">Coming up</p>
      {next.length ? (
        <ul className="space-y-0.5">
          {next.map((e, i) => <li key={i} className="flex gap-2 tabular-nums" title={e.x || ''}><span className="w-24 shrink-0 text-muted-foreground">{dayText(e.d)}</span><span>{e.t}</span></li>)}
        </ul>
      ) : <p className="text-muted-foreground">No board meeting or corporate action announced yet.</p>}
      {(info.board_last?.length > 0 || info.actions_past?.length > 0) && <p className="pt-1 font-medium">Recent</p>}
      <ul className="space-y-0.5">
        {(info.board_last || []).map((b, i) => <li key={`b${i}`} className="flex gap-2 tabular-nums" title={b.text}><span className="w-24 shrink-0 text-muted-foreground">{dayText(b.date)}</span><span>Board meeting — {b.purpose}</span></li>)}
        {(info.actions_past || []).map((a, i) => <li key={`a${i}`} className="flex gap-2 tabular-nums"><span className="w-24 shrink-0 text-muted-foreground">{dayText(a.ex_date)}</span><span>{a.what}</span></li>)}
      </ul>
      <p className="pt-1 text-xs text-muted-foreground">TradingView free screener and NSE · checked {info.checked}</p>
    </Box>
  )
}

/* price chart: candles (or a soft line) of the guiding timeframe with stop, buy / start and targets */
const RANGES = { mw: [['1Y', 52], ['3Y', 156], ['All', 9999]], wd: [['3M', 63], ['6M', 126], ['1Y', 250]], d75: [['3M', 63], ['6M', 126], ['1Y', 250]] }
function ChartCard({ id, member, r, c, p }) {
  const { state, data } = useStockChart(id, member)
  const rg = RANGES[r.pair] || RANGES.wd
  const [len, setLen] = useState(rg[1][1])
  const [mode, setMode] = useState('candle')
  const all = data?.candles || []
  const candles = all.slice(-len)
  const levels = [
    { value: r.stop, label: 'Stop', tone: 'danger' },
    { value: r.price, label: r.old ? 'Avg buy' : 'Buy', tone: 'foreground', dash: r.old ? undefined : false },
    r.old && r.start_price ? { value: r.start_price, label: 'Start', tone: 'info' } : null,
    r.t1 ? { value: r.t1, label: '1:1', tone: 'muted' } : null,
    r.t3 ? { value: r.t3, label: '1:3', tone: 'muted' } : null,
    r.t5 ? { value: r.t5, label: '1:5', tone: 'success' } : null,
  ].filter(Boolean)
  const first = candles[0]?.c, last = candles[candles.length - 1]?.c
  const chg = first && last ? (last / first - 1) * 100 : null
  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{p.lo} price</h3>
        {chg != null && <span className={cn('text-sm tabular-nums', chg >= 0 ? 'text-success' : 'text-danger')}>{chg >= 0 ? '+' : '−'}{fmtIn(Math.abs(chg), 1)}% in this view</span>}
        <span className="mr-auto" />
        <div className="flex rounded-full bg-muted p-0.5">
          {rg.map(([lb, n]) => <button key={lb} type="button" onClick={() => setLen(n)} className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', len === n ? 'bg-card shadow-sm' : 'text-muted-foreground')}>{lb}</button>)}
        </div>
        <div className="flex rounded-full bg-muted p-0.5">
          {[['candle', 'Candles'], ['area', 'Line']].map(([k, lb]) => <button key={k} type="button" onClick={() => setMode(k)} className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', mode === k ? 'bg-card shadow-sm' : 'text-muted-foreground')}>{lb}</button>)}
        </div>
      </div>
      {state === 'loading' && !data ? <Skeleton className="h-72 w-full rounded-xl" />
        : data?.error ? <p className="text-sm text-muted-foreground">{data.error}</p>
          : <PriceChart candles={candles} levels={levels} mode={mode} marker={{ t: r.old ? r.track_from : r.buy_date, label: r.old ? 'Rules start' : 'Bought' }} />}
      <p className="mt-1 text-[11px] text-muted-foreground">Closed candles of the {p.lo.toLowerCase()} timeframe that guides this stock · touch or hover for any candle{c.as_of ? ` · last check ${dayText(c.as_of)}` : ''}.</p>
    </Card>
  )
}

const MOMENTUM_SERIES = [{ key: 'R', label: 'Fast', cls: 'chart-1' }, { key: 'G', label: 'Signal', cls: 'chart-2' }, { key: 'B', label: 'Slow', cls: 'chart-6' }]
function MomentumPart({ id, member, hi }) {
  const { data } = useStockChart(id, member)
  if (!data?.momentum?.length) return null
  return (
    <div className="pt-2">
      <p className="text-xs font-medium text-muted-foreground">{hi} momentum, last {data.momentum.length} candles</p>
      <MomentumLines data={data.momentum} series={MOMENTUM_SERIES} />
    </div>
  )
}

/* Part 3B — optional option tools (owner, 18 Dec 2026): the idea for today + my recorded legs */
/* shares + option legs at expiry, from 80% to 120% of today's price */
const payoff = (legs, spot, qty) => Array.from({ length: 41 }, (_, k) => {
  const S = spot * (0.8 + k * 0.01)
  let y = (S - spot) * qty
  legs.forEach((l) => {
    const intr = l.type === 'CE' ? Math.max(0, S - l.strike) : Math.max(0, l.strike - S)
    y += (l.side === 'sell' ? l.price - intr : intr - l.price) * qty
  })
  return { x: S, y }
})
const LEG_WORD = { 'sell-CE': 'Sold call', 'buy-PE': 'Bought put', 'buy-CE': 'Bought call', 'sell-PE': 'Sold put' }
function OptionsBox({ id, member, r, mine }) {
  const { state, data } = useStockOptions(id, member)
  const [dlg, setDlg] = useState(null)          // { start } or { closing }
  const [learn, setLearn] = useState(false)
  const o = data?.idea, legs = data?.legs || []
  const open = legs.filter((l) => !l.closed)
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-semibold">Options (optional)</h3>
        {o?.expiry && <span className="text-xs text-muted-foreground tabular-nums">{dayText(o.expiry)} expiry · {o.dte} days · 1 lot {fmtIn(o.lot)} · you hold {fmtIn(o.held)} = {o.lots} lot{o.lots === 1 ? '' : 's'}</span>}
        {mine && <Button size="sm" variant="outline" onClick={() => setDlg({ start: { lot: o?.lot, lots: o?.lots || 1, expiry: o?.expiry } })}><Plus />Record an option</Button>}
      </div>
      {state === 'loading' && !data ? <Skeleton className="mt-3 h-24 w-full rounded-xl" /> : (
        <div className="mt-2 space-y-3 text-sm">
          {o?.error ? <p className="text-muted-foreground">{o.error}</p> : o && (
            <>
              <p>{o.why}</p>
              {o.results && <p className="text-muted-foreground">Results are due on {dayText(o.results)}, before this expiry.</p>}
              {o.note && <p className="text-muted-foreground">{o.note}</p>}
              {(o.ideas || []).length > 0 && (
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                  {o.ideas.map((i) => (
                    <div key={i.name} className="rounded-xl bg-muted/60 p-3">
                      <p className="font-medium">{i.name}</p>
                      <ul className="mt-1 space-y-0.5 tabular-nums">
                        {i.legs.map((l) => (
                          <li key={l.type + l.strike} className="flex flex-wrap items-center gap-2">
                            <Badge variant={l.side === 'sell' ? 'danger' : 'success'}>{l.side === 'sell' ? 'SELL' : 'BUY'}</Badge>
                            <span>{fmtIn(l.strike, 0)} {l.type} at {rs(l.price)}</span>
                            <span className="text-xs text-muted-foreground">OI {fmtIn(l.oi, 0)}</span>
                            {mine && <button type="button" className="text-xs font-semibold underline" onClick={() => setDlg({ start: { ...l, lot: o.lot, lots: o.lots, expiry: o.expiry } })}>I did this</button>}
                          </li>
                        ))}
                      </ul>
                      <PayoffChart className="mt-2" points={payoff(i.legs, o.spot, o.qty)} spot={o.spot} />
                      <p className="text-[10px] text-muted-foreground">Result at expiry for your {fmtIn(o.qty)} shares + this option, across prices (green = profit vs today).</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">{i.lines.map((x) => <li key={x}>{x}</li>)}</ul>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {legs.length > 0 && (
            <div>
              <p className="font-medium">My options on this stock</p>
              <ul className="mt-1 space-y-2">
                {legs.map((l) => (
                  <li key={l.id} className="rounded-xl border border-border p-2.5">
                    <div className="flex flex-wrap items-center gap-2 tabular-nums">
                      <span className="font-medium">{LEG_WORD[`${l.side}-${l.type}`]} {fmtIn(l.strike, 0)} {l.type}</span>
                      <span className="text-muted-foreground">{dayText(l.expiry)} · {l.lots} × {fmtIn(l.lot)} · at {rs(l.price)}</span>
                      {l.closed ? <Badge variant="muted">Closed at {rs(l.closed.price)}</Badge> : l.mark != null && <span className="text-muted-foreground">now {rs(l.mark)}</span>}
                      {l.pnl != null && <SignedNum v={l.pnl} d={0} />}
                      {mine && !l.closed && <Button size="sm" variant="ghost" className="ml-auto h-7" onClick={() => setDlg({ closing: l })}>Close it</Button>}
                      {mine && <Button size="sm" variant="ghost" className={cn('h-7', l.closed && 'ml-auto')} onClick={() => deleteLeg(id, l.id)}>Remove</Button>}
                    </div>
                    {(l.next || []).map((g) => <p key={g.text} className={cn('mt-1', g.kind === 'info' ? 'text-muted-foreground' : 'font-medium')}>{g.text}</p>)}
                  </li>
                ))}
              </ul>
              <p className="mt-1 tabular-nums">Option income booked <SignedNum v={data.income_booked} d={0} />{open.length > 0 && <> · open legs now <SignedNum v={data.income_open} d={0} /></>}</p>
            </div>
          )}
          <Button variant="ghost" size="sm" className="-ml-2 h-7" onClick={() => setLearn(!learn)}><BookOpen />Learn</Button>
          {learn && (
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              <li><b>Covered call</b>: you sell a call above the price and keep the premium. If the price ends above the strike, your shares go at the strike. It caps the upside, so it is shown only when the stock is resting — never in a strong trend.</li>
              <li><b>Collar</b>: sell a call and buy a put with that money. The fall below the put strike is covered; the rise above the call strike is given up. Useful when an exit fires but you want to keep a long-term holding.</li>
              <li><b>Protective put</b>: buy a put before results or a risky event. It costs a small premium; the upside stays open.</li>
              <li>Our test (Strong list, 2014–2026): a covered call earned slightly less than just holding (−0.4 to −0.5% a month); a collar kept about the same average and cut the worst months from −18.7% to −8 to −12%.</li>
              <li>Next steps for a recorded call: buy it back when 80% of the premium is earned or buying momentum is back; in the last week, if it is in the money, roll up and out or let the shares go.</li>
              <li>Margin: pledged cash shares give margin for the call; MTF shares cannot be pledged. Tax: the share sale is capital gains; option premium is F&amp;O business income (ITR-3).</li>
            </ul>
          )}
        </div>
      )}
      {mine && <OptionLegDialog open={!!dlg} onOpenChange={(v) => !v && setDlg(null)} stockId={id} symbol={r.symbol} start={dlg?.start} closing={dlg?.closing} />}
    </Card>
  )
}

/* a fresh ENTRY on a stock you hold: add more (tested, 18 Dec 2026) or why not */
function AddOnBox({ a, mine, onBuy }) {
  const small = a.kind === 'small'
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-semibold">{a.allowed ? 'Add-on allowed' : 'Fresh ENTRY — no add-on'}</h3>
        {a.allowed && <Badge variant="success">BUY more</Badge>}
        {a.allowed && mine && <Button size="sm" variant="outline" onClick={onBuy}><Plus />I bought the add-on</Button>}
      </div>
      <p className="mt-1 text-sm tabular-nums">
        Part 2 gave a fresh ENTRY on {dayText(a.date)} at <b>{rs(a.price)}</b> · your average {rs(a.avg)}.
        {a.allowed
          ? <> Buy {small ? 'half your normal amount (early entry)' : 'your normal amount'} as a separate add-on with its <b>own stop <span className="text-danger">{rs(a.stop)}</span></b> ({fmtIn(a.risk_pct, 1)}% risk) and its own 1:5 <span className="text-success">{rs(a.t5)}</span>. Add-ons open now: {a.addons} of 3.</>
          : <> {a.why}</>}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">In the test (95 Strong companies, 2014–2026) adding on a fresh ENTRY earned about 1.7 times the rupee profit of one buy; buying more every month while holding earned less. Each add-on is its own row with its own next step.</p>
    </Card>
  )
}

function Box({ title, children, className }) {
  return (
    <Card className={cn('p-4 sm:p-5', className)}>
      <h3 className="mb-2 font-semibold">{title}</h3>
      <div className="space-y-1.5 text-sm">{children}</div>
    </Card>
  )
}

/* ---- more company facts (owner, 19 Dec 2026) ---- */
const qText = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })
const HOLD = [
  { key: 'promoter', label: 'Promoter', cls: 'chart-1' },
  { key: 'fii', label: 'FII (foreign funds)', cls: 'chart-2' },
  { key: 'fdi', label: 'Foreign parent (FDI)', cls: 'chart-5' },
  { key: 'dii', label: 'DII (Indian funds, insurance)', cls: 'chart-3' },
  { key: 'retail', label: 'Retail (up to ₹2 lakh)', cls: 'chart-4' },
  { key: 'hni', label: 'HNI (above ₹2 lakh)', cls: 'chart-6' },
  { key: 'others', label: 'Others (companies, NRI, govt…)', cls: 'muted' },
]
const DOT = { 'chart-1': 'bg-chart-1', 'chart-2': 'bg-chart-2', 'chart-3': 'bg-chart-3', 'chart-4': 'bg-chart-4', 'chart-5': 'bg-chart-5', 'chart-6': 'bg-chart-6', muted: 'bg-muted-foreground/50' }
const Chg = ({ v }) => (v == null || Math.abs(v) < 0.005 ? <span className="text-muted-foreground">0.00</span>
  : <span className={v > 0 ? 'text-success' : 'text-danger'}>{v > 0 ? '▲' : '▼'} {fmtIn(Math.abs(v), 2)}</span>)
const cagr = (a, b, n) => (a > 0 && b > 0 && n > 0 ? ((b / a) ** (1 / n) - 1) * 100 : null)

function HoldingBox({ more, loading }) {
  const h = more?.holding || []
  const last = h[h.length - 1], first = h[0]
  const groups = HOLD.filter((g) => h.some((q) => q[g.key] > 0))
  const rows = h.map((q) => ({ label: qText(q.date), values: Object.fromEntries(HOLD.map((g) => [g.key, g.key === 'others' ? q.others + q.govt : q[g.key]])) }))
  return (
    <Box title="Who holds the shares">
      {!last ? <p className="text-muted-foreground">{loading ? 'Loading…' : 'Not available from NSE.'}</p> : <>
        <ShareStack rows={rows} groups={groups} />
        <table className="w-full text-xs tabular-nums">
          <thead><tr className="text-muted-foreground"><th className="text-left font-normal">Group</th><th className="text-right font-normal">{qText(last.date)}</th><th className="text-right font-normal">change since {qText(first.date)}</th></tr></thead>
          <tbody>
            {groups.map((g) => {
              const v = (q) => (g.key === 'others' ? q.others + q.govt : q[g.key])
              return (
                <tr key={g.key}>
                  <td className="py-0.5"><span className="flex items-center gap-1.5"><span className={cn('size-2.5 shrink-0 rounded-sm', DOT[g.cls])} />{g.label}</span></td>
                  <td className="text-right font-medium">{fmtIn(v(last), 2)}%</td>
                  <td className="text-right"><Chg v={v(last) - v(first)} /></td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="text-[11px] text-muted-foreground">Mutual funds {fmtIn(last.mf, 2)}% and insurance {fmtIn(last.insurance, 2)}% are inside DII · {fmtIn(last.holders)} shareholders · NSE shareholding filings, quarter ends.</p>
      </>}
    </Box>
  )
}

function ResultsBox({ more }) {
  const y = more?.years || []
  if (!y.length) return <Box title="Sales and net profit — 5 years"><p className="text-muted-foreground">{more ? 'Not available.' : 'Loading…'}</p></Box>
  const n = y.length - 1
  const gS = cagr(y[0].sales_cr, y[n].sales_cr, n), gP = cagr(y[0].profit_cr, y[n].profit_cr, n)
  const lossYears = y.filter((x) => x.profit_cr < 0).length
  return (
    <Box title="Sales and net profit — 5 years">
      <p className="text-xs font-medium text-muted-foreground">Net profit (₹ Cr)</p>
      <ColumnBars data={y.map((x) => ({ label: x.fy, v: x.profit_cr }))} series={[{ key: 'v', label: 'Net profit', cls: 'chart-1' }]} height={130} />
      <p className="text-xs font-medium text-muted-foreground">Sales (₹ Cr)</p>
      <ColumnBars data={y.map((x) => ({ label: x.fy, v: x.sales_cr }))} series={[{ key: 'v', label: 'Sales', cls: 'chart-3' }]} height={110} />
      <p className="tabular-nums">
        {gS != null && <>Sales grew <b>{fmtIn(gS, 1)}%</b> a year · </>}
        {gP != null && <>profit {gP >= 0 ? 'grew' : 'fell'} <b>{fmtIn(Math.abs(gP), 1)}%</b> a year ({y[0].fy}–{y[n].fy})</>}
        {more.dividend?.margin != null && <> · net margin {fmtIn(more.dividend.margin, 1)}%</>}
      </p>
      <p className="text-[11px] text-muted-foreground">{lossYears ? `${lossYears} loss year(s) in red. ` : 'No loss year. '}Yearly results, consolidated where filed; a one-time gain or loss shows in the year it was booked.</p>
    </Box>
  )
}

function DividendBox({ more }) {
  const y = more?.years || []
  const d = more?.dividend || {}
  if (!y.length) return null
  const paid = y.filter((x) => x.dps > 0)
  return (
    <Box title="Dividend and earnings per share">
      <ColumnBars data={y.map((x) => ({ label: x.fy, eps: x.eps, dps: x.dps || 0 }))}
        series={[{ key: 'eps', label: 'Earnings per share (₹)', cls: 'chart-6' }, { key: 'dps', label: 'Dividend per share (₹)', cls: 'chart-4' }]}
        fmt={(v) => fmtIn(v, v >= 100 ? 0 : 1)} height={150} />
      <p className="tabular-nums">
        {paid.length ? <>Dividend paid in <b>{paid.length} of {y.length}</b> years · last ₹{fmtIn(y[y.length - 1].dps || 0, 2)} a share</> : 'No dividend in these years'}
        {d.payout != null && <> · pays out {fmtIn(d.payout, 0)}% of profit</>}
        {d.yield != null && <> · yield {fmtIn(d.yield, 2)}% at today's price</>}
      </p>
      <p className="text-[11px] text-muted-foreground">The gap between the two bars is the profit the company keeps to grow. Exact ex-dates are in Company details.</p>
    </Box>
  )
}

function PeersBox({ more }) {
  const p = more?.peers || []
  if (!p.length) return null
  const maxM = Math.max(...p.map((x) => x.mcap_cr || 0), 1)
  return (
    <Box title={`Peers — ${more.industry}`}>
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[22rem] text-xs tabular-nums">
          <thead><tr className="text-muted-foreground">{['Stock', 'Market cap', 'PE', 'ROE %', '1 year'].map((h, i) => <th key={h} className={cn('px-1 pb-1 font-normal', i ? 'text-right' : 'text-left')}>{h}</th>)}</tr></thead>
          <tbody>
            {p.map((x) => (
              <tr key={x.symbol} className={cn(x.me && 'bg-info-soft/60 font-semibold')}>
                <td className="rounded-l-md px-1 py-1"><span className="block truncate">{x.symbol}</span><span className="block h-1 rounded-full bg-chart-1/70" style={{ width: `${Math.max(4, (x.mcap_cr / maxM) * 100)}%` }} /></td>
                <td className="px-1 text-right">₹{fmtIn(x.mcap_cr)} Cr</td>
                <td className="px-1 text-right">{x.pe == null ? '—' : fmtIn(x.pe, 1)}</td>
                <td className="px-1 text-right">{x.roe == null ? '—' : fmtIn(x.roe, 1)}</td>
                <td className={cn('rounded-r-md px-1 text-right', x.year == null ? '' : x.year >= 0 ? 'text-success' : 'text-danger')}>{x.year == null ? '—' : `${x.year >= 0 ? '+' : '−'}${fmtIn(Math.abs(x.year), 1)}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted-foreground">Same industry on NSE, the 5 closest in size to this stock (blue row). Blue bar = market cap. TradingView free screener, checked {more.checked}.</p>
    </Box>
  )
}

export function MyStockDetail({ id, member = '' }) {
  const { state, data, error } = useMyStock(id, member)
  const { info: company } = useCompanyInfo(data?.row?.symbol)
  const { state: moreState, more } = useCompanyMore(data?.row?.symbol)
  const hasOptions = !!data?.row && !data.row.closed && !!(data.tags?.fno || data.row.legs?.length)
  const { state: optState, data: opt } = useStockOptions(id, member, hasOptions)
  const { data: chart } = useStockChart(id, member)
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  if (state === 'loading' && !data) return <Skeleton className="h-96 w-full rounded-2xl" />
  if (!data?.row) return <Alert tone="danger" title={error || 'This stock is not in the list.'} />
  const r = data.row, c = r.check || {}, p = pairOf(r.pair), s = STEPS[c.step]
  const q = data.quality, tg = data.tags || {}
  const notes = stepNotes(r)
  const from = (v) => (c.close != null && v ? `${v >= c.close ? '+' : '−'}${fmtIn(Math.abs((v - c.close) / c.close * 100), 1)}% from close` : '')
  const f = c.fib
  const board = actionBoard(data, opt, optState, { facts: chart?.facts, company, more, quality: q })

  return (
    <div className="space-y-4 lg:space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" asChild><Link to="/app/analysis/mine#part3"><ArrowLeft />My Analysis</Link></Button>
        <h1 className="mr-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl font-semibold tracking-tight"><span className="flex items-center gap-1">{r.symbol}<TvLink name={r.symbol} tf={p.tvTf} label /></span><CompanyLine info={company} ltp={r.ltp} /></h1>
        {data.mine && <Button variant="outline" size="sm" onClick={() => setEditing(true)}><Pencil />Edit</Button>}
      </div>
      <p className="-mt-2 text-sm text-muted-foreground">{q?.company || company?.name || r.company} · {p.label} {p.tf} · bought {fmtIn(r.qty)} on {dayText(r.buy_date)} at {rs(r.price)}{r.left !== r.qty && ` · ${fmtIn(r.left)} still held`}</p>

      {board && <ActionBoard rows={board.rows} watch={board.watch}
        note={board.asOf ? `rules after the close of ${dayText(board.asOf)}${board.fresh ? '' : ' — not updated today'}${r.ltp ? ` · price ${r.ltp_at}` : ''}` : ''}
        footer="The action always comes from the tested rules (shield). EMA, RSI, Fibonacci, Elliott waves, company numbers and events explain it; they never change it. Elliott waves showed no steady edge in our test. Options are optional." />}

      <ChartCard id={id} member={member} r={r} c={c} p={p} />

      {/* 1. next step */}
      <Card className="border-2 p-4 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Next step{c.as_of ? ` · after the close of ${dayText(c.as_of)}` : ''}</p>
        {r.closed ? <p className="mt-1 text-xl font-semibold">Sold — this stock is closed.</p>
          : s ? (
            <>
              <div className="mt-1 flex flex-wrap items-center gap-2"><Badge variant={s.tone} className="px-3 py-1 text-base">{s.label}</Badge>{!r.fresh && <span className="text-xs text-muted-foreground">not updated today</span>}</div>
              <p className="mt-2 text-[15px]"><b>Why:</b> {s.why(r, c, p)}</p>
              <details className="mt-2 rounded-xl bg-muted/60 p-3 text-sm">
                <summary className="flex cursor-pointer items-center gap-1.5 font-semibold"><BookOpen className="size-4" />Learn</summary>
                <p className="mt-1.5">{s.learn}</p>
              </details>
            </>
          ) : <p className="mt-1 text-sm text-muted-foreground">The next step appears after the next check (after the close, with any connected Zerodha login).</p>}
        {!!notes.length && !r.closed && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{notes.map((n) => <li key={n}>{n}</li>)}</ul>}
      </Card>

      {hasOptions && <OptionsBox id={id} member={member} r={r} mine={data.mine} />}

      {!r.closed && r.addon_box && <AddOnBox a={r.addon_box} mine={data.mine} onBuy={() => setAdding(true)} />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5 2xl:grid-cols-3">
        {/* 2. trade plan */}
        <Box title="Trade plan">
          <p className="tabular-nums">{r.ltp ? <>LTP <b>{rs(r.ltp)}</b> <span className="text-muted-foreground">({r.ltp_at})</span> · </> : null}Close {rs(c.close)} {c.as_of && <span className="text-muted-foreground">({dayText(c.as_of)}, used by the rules)</span>} · P&L (₹) {r.closed ? <SignedNum v={r.booked} d={0} /> : <SignedNum v={r.open_pnl} d={0} />}</p>
          {r.old && <p className="text-muted-foreground">Old holding: the plan is measured from {rs(r.start_price)} (close when the rules started, {dayText(r.track_from)}). Your buy price is used only for P&amp;L.</p>}
          <p className="tabular-nums">Buy {rs(r.price)}{r.funding === 'mtf' ? ' (MTF)' : ''} · Stop <b className="text-danger">{rs(r.stop)}</b> <span className="text-muted-foreground">({from(r.stop)})</span> · Risk {rs(r.risk)} a share</p>
          <p className="tabular-nums">1:1 {rs(r.t1)} <span className="text-muted-foreground">({from(r.t1)}, information)</span></p>
          <p className="tabular-nums">1:3 <b className="text-success">{rs(r.t3)}</b> <span className="text-muted-foreground">({from(r.t3)}, information)</span></p>
          <p className="tabular-nums">1:5 <b className="text-success">{rs(r.t5)}</b> <span className="text-muted-foreground">({from(r.t5)}) — book the profit here</span></p>
          {r.risk && !r.closed && <TradeLadder stop={r.stop} entry={r.ref} entryLabel={r.old ? 'Start' : 'Buy'} price={r.price_now}
            steps={[{ value: r.t1, label: '1:1' }, { value: r.t3, label: '1:3' }, { value: r.t5, label: '1:5', tone: 'text-success' }]} />}
          <p className="text-muted-foreground">Keep the stop where it is. In the test, moving it to cost at 1:1 or booking half at 1:3 lowered profit.</p>
        </Box>

        {/* 3. momentum */}
        <Box title="Momentum">
          {c.htf || ((r.pair === 'rev' || r.pair === 'gfs') && c.ltf_lines) ? <>
            {c.htf && <p><b>{p.hi}:</b> {c.htf_short ? 'not enough history' : HTF_WORDS[c.htf] || c.htf} — {lines(c.htf_lines)} <span className="text-muted-foreground">({dayText(c.htf_lines?.date)})</span></p>}
            <p><b>{p.lo}:</b> {lines(c.ltf_lines)} <span className="text-muted-foreground">({dayText(c.ltf_lines?.date)})</span></p>
            {c.htf && <p><b>Weekly trend:</b> {{ BULLISH: 'up', BEARISH: 'down', MIXED: 'mixed' }[c.weekly] || '—'}</p>}
            <p className="text-muted-foreground">{holdFacts(r, c, p)}</p>
            <MomentumPart id={id} member={member} hi={p.hi} />
          </> : <p className="text-muted-foreground">Appears after the next check.</p>}
        </Box>

        {/* 4. Fibonacci (information only) */}
        <Box title="Fibonacci (information only)">
          {!f ? <p className="text-muted-foreground">{c.htf ? 'No rise yet in the last 60 candles.' : 'Appears after the next check.'}</p> : <>
            <p className="text-muted-foreground">Latest rise {rs(f.low)} ({dayText(f.low_date)}) → {rs(f.high)} ({dayText(f.high_date)})</p>
            <p className="tabular-nums">Dip zones: 38.2% <b>{rs(f.r382)}</b> · 50% <b>{rs(f.r50)}</b> · 61.8% <b>{rs(f.r618)}</b></p>
            <p className="tabular-nums">Above: 127.2% <b>{rs(f.e1272)}</b> · 161.8% <b>{rs(f.e1618)}</b></p>
            <p className="text-muted-foreground">{f.at_high ? 'The price is at the top of this rise now.' : `Since the top it dipped ${fmtIn(f.dip_pct, 0)}% of the rise.`} It never changes the next step.</p>
          </>}
        </Box>

        {/* 5. Part 1 facts */}
        <Box title="Company facts (Part 1)">
          <p className="flex flex-wrap gap-1.5">
            {q?.grade ? <Badge variant={GRADE[q.grade]?.[1]}>{GRADE[q.grade]?.[0]}</Badge> : <Badge variant="sand">Not in NIFTY 500 list</Badge>}
            {q?.price_tag && <Badge variant="muted">{TAG[q.price_tag]}</Badge>}
            {tg.liquid && <Badge variant="ink">Best liquidity</Badge>}
            {tg.ban && <Badge variant="yellow">F&O ban today</Badge>}
            {r.funding === 'mtf' && <Badge variant="butter">MTF</Badge>}
            {r.old && <Badge variant="muted">Old holding</Badge>}
          </p>
          {q?.industry && <p>Industry: {q.industry}</p>}
          <p>{tg.fno ? `F&O stock · 1 lot = ${fmtIn(tg.lot)} shares${r.price_now ? ` ≈ ₹${fmtIn(tg.lot * r.price_now / 1e5, 1)} lakh` : ''}` : 'Not an F&O stock.'}
            {tg.lot_next && <> · <b>from {tg.lot_next_month?.replace('-', ' 20')}: {fmtIn(tg.lot_next)} shares</b></>}
            {tg.fno && <> · you hold {fmtIn(data.held_total ?? r.left)}{data.held_total > r.left ? ' (cash + MTF rows together)' : ''}{(data.held_total ?? r.left) >= (tg.lot_next || tg.lot) ? ' — at least 1 lot' : ''}</>}</p>
          <p>{c.results ? `Next results: ${dayText(c.results)}` : tg.results ? `Next results: ${dayText(tg.results)}` : data.results_note}</p>
        </Box>

        {/* 6. company details */}
        <CompanyBox info={company} />

        {/* 7–10. who holds the shares, 5 years of results, dividends, peers (information only) */}
        <HoldingBox more={more} loading={moreState === 'loading'} />
        <ResultsBox more={more} />
        <DividendBox more={more} />
        <PeersBox more={more} />

        {/* 11. step history */}
        <Box title="Step history" className="2xl:col-span-3">
          {!(r.steps || []).length ? <p className="text-muted-foreground">No step yet.</p> : (
            <ul className="space-y-1">
              {[...r.steps].reverse().map((x, i) => (
                <li key={i} className="flex flex-wrap gap-2 tabular-nums"><span className="w-24 shrink-0 text-muted-foreground">{dayText(x.date)}</span><span>{x.text || STEPS[x.step]?.label}</span></li>
              ))}
            </ul>
          )}
          {r.note && <p className="mt-2 text-muted-foreground">Your note: {r.note}</p>}
        </Box>
      </div>

      {data.mine && <MyStockDialog open={editing} onOpenChange={setEditing} edit={r} />}
      {data.mine && r.addon_box && <MyStockDialog open={adding} onOpenChange={setAdding}
        start={{ symbol: r.symbol, pair: r.pair, kind: r.addon_box.kind, buy_date: r.addon_box.date, price: r.addon_box.price, stop: r.addon_box.stop, addon: true, funding: 'cash' }} />}
    </div>
  )
}

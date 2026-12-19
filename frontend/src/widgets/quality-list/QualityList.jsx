import { useMemo, useState } from 'react'
import { Check, ChevronDown, ExternalLink, FileSpreadsheet, HelpCircle, ListChecks, Loader2, Minus, Star, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button, Card, Input, Label, SearchInput, Select, Skeleton, Switch } from '@/components/ui'
import { TvLink, TvWatchlist, fmtIn } from '@/components/common'
import { GRADES, IPO_PERIODS, PRICE_TAGS, downloadQualityExcel, filterQuality, ipoAge, ipoInPeriod, useIpoPeriod, shortDate, tvName, useAnalysisStars, useQualityList, useStockTags } from '@/hooks/useQualityList'

const TABS = [['investable', 'Strong company'], ['watch', 'Watchlist'], ['avoid', 'Avoid'], ['stars', '★ My stars'], ['all', 'All 500']]
const PASS_TEXT = {
  5: 'Only one check short — the closest to becoming a Strong company.',
  4: 'Two checks short — keep watching after each result.',
  3: 'Half the checks fail.',
  2: 'Most checks fail.',
  1: 'Almost every check fails.',
  0: 'No check passes (or the figures are not published).',
}
const TAB_FILE = { investable: 'Strong companies', watch: 'Watchlist', avoid: 'Avoid', stars: 'My stars', all: 'All NIFTY 500' }
const pct = (v, d = 1) => (v == null ? '—' : `${v > 0 ? '+' : ''}${fmtIn(v, d)}%`)
const cr = (v) => (v == null ? '—' : `₹${fmtIn(v, 0)} Cr`)

/* What each check found, in plain words. */
function valueText(i, c, row) {
  const v = c.value
  if (c.ok === null) return 'No data published'
  switch (i) {
    case 0: return `Sales up in ${v.sales_up} of ${v.years} years (${pct(v.sales_chg, 0)}) · Profit up in ${v.profit_up} of ${v.profit_years} years (${pct(v.profit_chg, 0)})`
    case 1: return row.financial ? `${fmtIn(v, 2)}% — banks and finance companies are judged on return on assets, as lending (debt) is their business` : `${fmtIn(v, 2)}`
    case 2: return `${fmtIn(v, 1)}%${row.roe_calc ? ' — worked out as the latest yearly net profit ÷ shareholders’ equity (the screener has none yet for this new listing)' : ''}`
    case 3: return v.none ? 'No promoter group — a professionally run company, so this check is not used'
      : `${fmtIn(v.promoter, 1)}%${v.change != null ? ` (${v.change > 0 ? '+' : ''}${fmtIn(v.change, 2)} vs a quarter ago)` : ''}`
    case 4: return `Latest year ${cr(v.fy_cr)} · last 12 months ${cr(v.ttm_cr)}`
    case 5: return cr(v)
    default: return ''
  }
}

function Mark({ ok, na }) {
  if (na) return <span className="flex size-6 items-center justify-center rounded-full bg-muted text-muted-foreground" title="Not used"><Minus className="size-3.5" /></span>
  if (ok === null) return <span className="flex size-6 items-center justify-center rounded-full bg-muted text-muted-foreground" title="No data"><HelpCircle className="size-3.5" /></span>
  return ok
    ? <span className="flex size-6 items-center justify-center rounded-full bg-success-soft text-success" title="Pass"><Check className="size-3.5" /></span>
    : <span className="flex size-6 items-center justify-center rounded-full bg-danger-soft text-danger" title="Fail"><X className="size-3.5" /></span>
}

function Dots({ checks }) {
  return (
    <span className="flex gap-1" aria-label={`${checks.filter((c) => c.ok).length} of 6 checks pass`}>
      {checks.map((c, i) => (
        <span key={i} className={cn('size-2.5 rounded-full', c.na ? 'bg-muted-foreground/40' : c.ok === null ? 'bg-muted' : c.ok ? 'bg-success' : 'bg-danger')} />
      ))}
    </span>
  )
}

/* The information line under the 6 checks (owner, 18 Dec 2026): F&O, lot, ban, results, liquidity. */
function TagLine({ x, t, liquidCr, resultsNote }) {
  if (!t) return null
  const lotValue = t.lot && x.price ? t.lot * x.price : null
  return (
    <div className="space-y-1 rounded-xl bg-muted/60 p-2.5 text-xs">
      {t.liquid && (
        <p><b>Best liquidity · Covered-call ready.</b> An F&amp;O stock with about ₹{fmtIn(t.turnover_cr, 0)} Cr traded on an average day (needs ₹{fmtIn(liquidCr, 0)} Cr+),
          so its monthly options normally have buyers and sellers near the price. If you hold 1 lot or more, a covered call can earn extra each month.</p>
      )}
      <p>
        <b>F&amp;O:</b>{' '}
        {t.fno
          ? <>yes · 1 lot = <b>{fmtIn(t.lot, 0)} shares</b>{lotValue ? <> ≈ <b>₹{fmtIn(lotValue / 1e5, 1)} lakh</b> at today’s price</> : null}
            {!t.liquid && t.turnover_cr != null && <> · about ₹{fmtIn(t.turnover_cr, 0)} Cr traded a day (options may be thin)</>}</>
          : <>no — this stock has no futures or options, so no covered call; protect it with a stop loss only.</>}
      </p>
      {t.ban && <p><b>In the F&amp;O ban today:</b> too many open F&amp;O positions, so nobody may start a new futures or options position in it today. Buying or selling the shares is not affected.</p>}
      <p><b>Next results:</b> {t.results ? <><b>{shortDate(t.results)}</b> — prices can jump either way that day.</> : <>date not announced yet. {resultsNote}</>}</p>
    </div>
  )
}

function Row({ x, t, liquidCr, resultsNote, open, onToggle, star, onStar }) {
  const g = GRADES[x.grade]
  return (
    <div className={cn('rounded-2xl border border-border/70 bg-card', open && 'ring-1 ring-ring/40')}>
      <div className="flex items-center">
      <button type="button" onClick={onStar} aria-pressed={star} title={star ? 'Remove from my stars' : 'Add to my stars'} aria-label={`${star ? 'Remove' : 'Add'} ${x.symbol} ${star ? 'from' : 'to'} my stars`}
        className="ml-2 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <Star className={cn('size-4', star && 'fill-primary text-foreground')} />
      </button>
      <button type="button" onClick={onToggle} aria-expanded={open}
        className="flex w-full min-w-0 items-center gap-3 p-3 pl-1.5 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <b className="truncate">{x.symbol}</b><TvLink name={x.symbol} />
            <Badge variant={g.tone}>{g.short} · {x.passed}/6</Badge>
            {x.price_tag && <Badge variant={PRICE_TAGS[x.price_tag].tone} title={PRICE_TAGS[x.price_tag].text}>{PRICE_TAGS[x.price_tag].label}</Badge>}
            {x.loss_making && <Badge variant="muted">Loss-making</Badge>}
            {t?.liquid && <Badge variant="ink" title="F&O stock with high daily trading — covered-call ready">Best liquidity<span className="hidden sm:inline"> · Covered-call ready</span></Badge>}
            {t?.ban && <Badge variant="yellow" title="No new F&O positions today">F&amp;O ban today</Badge>}
            {t?.results && <Badge variant="sand" title="Next results date">Results {shortDate(t.results)}</Badge>}
          </div>
          <p className="truncate text-xs text-muted-foreground">{x.company}</p>
          <p className="truncate text-[11px] text-muted-foreground">{x.industry}</p>
          {x.ipo && (
            <p className="truncate text-[11px] tabular-nums text-muted-foreground">
              Listed {new Date(`${x.listed}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })} · {ipoAge(x.age_days)} ago
              {x.issue_price ? <> · issue ₹{fmtIn(x.issue_price, 0)}</> : null}
              {x.vs_issue != null && <> · <span className={x.vs_issue >= 0 ? 'text-success' : 'text-danger'}>{pct(x.vs_issue)} from issue</span></>}
            </p>
          )}
        </div>
        <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
          <Dots checks={x.checks} />
          <span className="text-[11px] text-muted-foreground tabular-nums">{cr(x.mcap_cr)}</span>
        </div>
        <div className="w-20 shrink-0 text-right">
          <p className="text-sm font-semibold tabular-nums">{x.price != null ? `₹${fmtIn(x.price, 2)}` : '—'}</p>
          <p className="text-[11px] text-muted-foreground tabular-nums">PE {x.pe > 0 ? fmtIn(x.pe, 1) : '—'}</p>
        </div>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      </div>
      {open && (
        <div className="space-y-2 border-t border-border/70 p-3 sm:p-4">
          {x.checks.map((c, i) => (
            <div key={c.label} className="flex items-start gap-3">
              <Mark ok={c.ok} na={c.na} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{i + 1}. {c.label} <span className="font-normal text-muted-foreground">— needs: {c.need}</span></p>
                <p className="text-sm text-muted-foreground">{valueText(i, c, x)}</p>
              </div>
            </div>
          ))}
          <TagLine x={x} t={t} liquidCr={liquidCr} resultsNote={resultsNote} />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-muted/60 p-2.5 text-xs">
            <span className="min-w-0 flex-1 basis-full">
              <b>Price tag{x.price_tag ? `: ${PRICE_TAGS[x.price_tag].label}` : ''}.</b>{' '}
              {x.fair_value
                ? <>Rough fair value ≈ <b>₹{fmtIn(x.fair_value, 0)}</b> = earnings per share ₹{fmtIn(x.price / x.pe, 2)} × the industry’s middle PE {fmtIn(x.industry_pe, 1)} ({x.peers} companies). Price ₹{fmtIn(x.price, 2)} is <b>{fmtIn(Math.abs(x.value_gap), 0)}% {x.value_gap < 0 ? 'below' : 'above'}</b> it. Only a rough guide — not part of the 6 checks.</>
                : x.price_tag === undefined ? 'The price tag appears once the list is checked again (press “Check again” at the top).'
                : x.loss_making ? 'No price tag — the company made a loss in the last 12 months, so there is no PE.' : 'No price tag — not enough similar companies to compare the PE with.'}
            </span>
            <a href={`https://www.screener.in/company/${encodeURIComponent(x.symbol)}/`} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline">
              Pledge &amp; full numbers on screener.in<ExternalLink className="size-3" />
            </a>
          </div>
        </div>
      )}
    </div>
  )
}

function SourcePick({ source, onSource }) {
  return (
    <div role="tablist" aria-label="Stock list" className="flex rounded-full bg-muted p-0.5">
      {SOURCES.map(([k, label]) => (
        <button key={k || 'n500'} role="tab" aria-selected={source === k} type="button" onClick={() => onSource(k)}
          className={cn('rounded-full px-3.5 py-1 text-sm font-semibold', source === k ? 'bg-card shadow-sm' : 'text-muted-foreground')}>{label}</button>
      ))}
    </div>
  )
}

/* The graded list: tabs per group, search, industry, price tag, sort.
   Tap a stock to see its 6 checks. `grade` / `onGrade` let the page drive the tab. */
const SOURCES = [['', 'NIFTY 500'], ['ipo', 'IPOs']]
export function QualityList({ grade, onGrade, className }) {
  const [source, setSource] = useState('')
  const { period, range, setPeriod, setRange, label: periodWord } = useIpoPeriod()
  const [clearAsk, setClearAsk] = useState(false)
  const ql = useQualityList(source)
  const { state, building } = ql
  const ipo = source === 'ipo'
  // IPOs: only those listed in the chosen period; counts follow the period (owner, 19 Dec 2026)
  const rows = useMemo(() => (ipo ? ipoInPeriod(ql.rows, period, range.from, range.to) : ql.rows), [ipo, ql.rows, period, range])
  const sectors = useMemo(() => (ipo ? [...new Set(rows.map((x) => x.industry).filter(Boolean))].sort() : ql.sectors), [ipo, rows, ql.sectors])
  const counts = useMemo(() => (ipo ? Object.fromEntries(['investable', 'watch', 'avoid'].map((k) => [k, rows.filter((x) => x.grade === k).length])) : ql.counts), [ipo, rows, ql.counts])
  const total = ipo ? rows.length : ql.total
  const { stars, isStar, toggle, clear } = useAnalysisStars()
  const { tags, liquidCr, resultsNote } = useStockTags()
  const [saving, setSaving] = useState(false)
  const [own, setOwn] = useState('investable')
  const g = grade ?? own
  const setG = onGrade ?? setOwn
  const [f, setF] = useState({ q: '', sector: '', price: '', fno: '', sort: 'passed' })
  const [open, setOpen] = useState(null)
  const shown = useMemo(() => filterQuality(rows, { ...f, grade: g, stars }, tags), [rows, f, g, stars, tags])
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  // Watchlist and Avoid are split by how many checks pass (owner, 13 Dec 2026): 5/6 and 4/6; 3/6, 2/6 …
  const groups = useMemo(() => {
    if (g !== 'watch' && g !== 'avoid') return [[null, shown]]
    const by = {}
    shown.forEach((x) => { (by[x.passed] ||= []).push(x) })
    return Object.keys(by).map(Number).sort((a, b) => b - a).map((n) => [n, by[n]])
  }, [shown, g])
  const tabCount = { ...counts, stars: rows.filter((x) => stars.includes(x.symbol)).length, all: total }
  // stars of the list on screen (NIFTY 500, or the IPOs of the chosen period)
  const listStars = rows.filter((x) => stars.includes(x.symbol)).map((x) => x.symbol)
  const clearAll = async () => { await clear(listStars); setClearAsk(false) }
  const fileName = `${ipo ? `IPO ${periodWord} - ` : ''}${g === 'all' && ipo ? 'All IPOs' : TAB_FILE[g] || 'List'}${f.price ? ` - ${PRICE_TAGS[f.price].label}` : ''}${f.fno ? ` - ${f.fno === 'liquid' ? 'Best liquidity' : 'F&O'}` : ''}${f.sector ? ` - ${f.sector}` : ''}`
  const excel = async () => { setSaving(true); await downloadQualityExcel(shown.map((x) => x.symbol), fileName, source); setSaving(false) }

  if (!rows.length && (state === 'loading' || building)) {
    return (
      <Card className={cn('p-6', className)}>
        <SourcePick source={source} onSource={setSource} />
        <p className="mt-3 text-sm text-muted-foreground">{building ? `Checking all ${ipo ? 'IPO' : '500'} companies for the first time — this takes under a minute…` : 'Loading…'}</p>
        <Skeleton className="mt-4 h-64 w-full rounded-2xl" />
      </Card>
    )
  }
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><ListChecks className="size-5" />Part 1 result — your stock list</h3>
        <span className="text-xs text-muted-foreground">tap a stock to see its 6 checks</span>
        <span className="mr-auto" />
        <SourcePick source={source} onSource={(s) => { setSource(s); setOpen(null) }} />
      </div>
      {ipo && (
        <div className="mb-3 space-y-2 rounded-2xl bg-info-soft/50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">IPOs listed in</span>
            {IPO_PERIODS.map(([k, label]) => (
              <button key={k} type="button" onClick={() => setPeriod(k)}
                className={cn('rounded-full border px-3 py-1 text-xs font-semibold', period === k ? 'border-info bg-card text-info' : 'border-transparent bg-card/60 text-muted-foreground hover:bg-card')}>{label}</button>
            ))}
            {period === 'custom' && (
              <span className="flex flex-wrap items-center gap-2 text-xs">
                <Label htmlFor="ipo-from" className="text-xs">From</Label>
                <Input id="ipo-from" type="date" value={range.from} max={range.to || undefined} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} className="h-8 w-auto" />
                <Label htmlFor="ipo-to" className="text-xs">to</Label>
                <Input id="ipo-to" type="date" value={range.to} min={range.from || undefined} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} className="h-8 w-auto" />
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Mainboard IPOs from NSE (SME IPOs left out), graded with the same 6 checks and limits as the NIFTY 500. A new listing that has no ROE yet gets it worked out from its yearly profit ÷ equity; one too new to have yearly figures shows “No data”.
            Strong IPOs also go to the Part 2 scan, but the chart needs history: Monthly → Weekly about 2½ years of trading, Weekly → Daily about 30 weeks.
            {ql.builtAt && <> Checked {ql.builtAt} IST.</>}
          </p>
        </div>
      )}

      <div role="tablist" aria-label="Group" className="flex flex-wrap gap-2">
        {TABS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={g === k} type="button" onClick={() => { setG(k); setOpen(null) }}
            className={cn('rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              g === k ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:bg-muted/60')}>
            {k === 'all' && ipo ? 'All IPOs' : label} <span className="tabular-nums opacity-70">{tabCount[k] ?? 0}</span>
          </button>
        ))}
      </div>
      {GRADES[g] && <p className="mt-2 text-sm text-muted-foreground">{GRADES[g].text}</p>}
      {g === 'stars' && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <p className="mr-auto text-sm text-muted-foreground">Your own short list — tap ☆ on any stock to add it. Only you see your stars.</p>
          {!!listStars.length && (clearAsk ? (
            <span className="flex flex-wrap items-center gap-2 rounded-full bg-danger-soft px-3 py-1 text-sm">
              Remove all {listStars.length} {ipo ? 'IPO' : 'NIFTY 500'} star{listStars.length === 1 ? '' : 's'}?
              <Button size="sm" variant="outline" onClick={clearAll}>Yes, clear</Button>
              <Button size="sm" variant="ghost" onClick={() => setClearAsk(false)}>No</Button>
            </span>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setClearAsk(true)}><X />Clear all stars ({listStars.length})</Button>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <SearchInput wrapperClassName="w-full min-w-0 flex-1 sm:basis-64" className="bg-muted/60" placeholder="Search company or symbol"
          value={f.q} onChange={(e) => set('q')(e.target.value)} aria-label="Search company or symbol" />
        <Select aria-label="Industry" value={f.sector} onChange={(e) => set('sector')(e.target.value)} className="w-full sm:w-auto sm:min-w-[12rem]">
          <option value="">All industries</option>
          {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
        <Select aria-label="Sort by" value={f.sort} onChange={(e) => set('sort')(e.target.value)} className="w-full sm:w-auto">
          <option value="passed">Sort: most checks passed</option>
          <option value="mcap">Sort: biggest company</option>
          <option value="roe">Sort: highest ROE</option>
          <option value="pe">Sort: cheapest PE</option>
          <option value="discount">Sort: biggest discount</option>
          <option value="name">Sort: name A–Z</option>
        </Select>
        <Select aria-label="Price tag" value={f.price} onChange={(e) => set('price')(e.target.value)} className="w-full sm:w-auto">
          <option value="">Any price tag</option>
          {Object.entries(PRICE_TAGS).map(([k, t]) => <option key={k} value={k}>Only {t.label}</option>)}
        </Select>
        <Select aria-label="F&O" value={f.fno} onChange={(e) => set('fno')(e.target.value)} className="w-full sm:w-auto">
          <option value="">F&amp;O or not</option>
          <option value="fno">Only F&amp;O stocks</option>
          <option value="liquid">Only best liquidity · covered-call ready</option>
        </Select>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-xs text-muted-foreground">{shown.length} stock{shown.length === 1 ? '' : 's'}</p>
        {!!shown.length && (
          <>
            <TvWatchlist small names={shown.map((x) => tvName(x.symbol))} file={`Garuda ${fileName}`} />
            <Button variant="outline" size="sm" onClick={excel} disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />}Excel</Button>
          </>
        )}
      </div>
      {!shown.length && <p className="mt-2 rounded-2xl bg-muted/60 p-6 text-center text-sm text-muted-foreground">{g === 'stars' ? 'No stars yet — tap ☆ beside any stock to keep it in your own list.' : 'No stock matches these filters.'}</p>}
      <div className="mt-2 space-y-5">
        {groups.map(([n, list]) => (
          <section key={n} aria-label={n == null ? 'Stocks' : `${n} of 6 checks pass`}>
            {n != null && (
              <h4 className="mb-2 flex flex-wrap items-center gap-2 border-b border-border/70 pb-1.5">
                <Badge variant={GRADES[g].tone} className="text-xs">{n}/6</Badge>
                <span className="text-sm font-semibold">{n} of 6 checks pass</span>
                <Badge variant="muted">{list.length} stock{list.length === 1 ? '' : 's'}</Badge>
                <span className="text-xs text-muted-foreground">{PASS_TEXT[n]}</span>
              </h4>
            )}
            <div className="grid grid-cols-1 items-start gap-2 xl:grid-cols-2 min-[1800px]:grid-cols-3">
              {list.map((x) => (
                <Row key={x.symbol} x={x} t={tags[x.symbol]} liquidCr={liquidCr} resultsNote={resultsNote} open={open === x.symbol} onToggle={() => setOpen(open === x.symbol ? null : x.symbol)}
                  star={isStar(x.symbol)} onStar={() => toggle(x.symbol)} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </Card>
  )
}

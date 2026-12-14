import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownUp, Briefcase, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Card, SearchInput, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { usePortfolio, usePortfolioTrend, rupees } from '@/hooks/usePortfolio'
import { GRADES, useQualityList } from '@/hooks/useQualityList'

const pct = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(2)}%`)
const tone = (v) => (v > 0 ? 'text-success' : v < 0 ? 'text-danger' : '')

const COLS = [
  ['symbol', 'Stock'], ['qty', 'Qty'], ['avg', 'Avg price'], ['ltp', 'Price'], ['invested', 'Invested'], ['value', 'Value'],
  ['weight', 'Weight'], ['quality', 'Company check'], ['pnl', 'P&L'], ['pnl_pct', 'P&L %'], ['day_pct', 'Today'], ['from_high', 'From 52w high'], ['above200', '200-day avg'],
]

/* Every stock you hold — sort by any column; search by name. */
export function ZerodhaHoldings({ className }) {
  const { stocks, state, broker } = usePortfolio()
  const { per } = usePortfolioTrend()
  const { bySymbol, changes } = useQualityList()
  const RANK = { investable: 3, watch: 2, avoid: 1 }
  const [sort, setSort] = useState({ key: 'value', dir: -1 })
  const [q, setQ] = useState('')
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return stocks
      .map((s) => ({ ...s, ...(per[s.symbol] || {}), grade: bySymbol[s.symbol]?.grade, quality: RANK[bySymbol[s.symbol]?.grade] }))
      .filter((s) => !t || s.symbol.toLowerCase().includes(t) || s.company.toLowerCase().includes(t) || s.sector.toLowerCase().includes(t))
      .sort((a, b) => {
        const x = a[sort.key], y = b[sort.key]
        if (typeof x === 'string') return x.localeCompare(y) * sort.dir
        return ((x ?? -1e15) - (y ?? -1e15)) * sort.dir
      })
  }, [stocks, per, sort, q, bySymbol]) // eslint-disable-line react-hooks/exhaustive-deps
  const graded = stocks.filter((s) => bySymbol[s.symbol])
  const weak = graded.filter((s) => bySymbol[s.symbol].grade !== 'investable')
  const dropped = changes.filter((c) => c.from === 'investable' && c.to !== 'investable' && stocks.some((s) => s.symbol === c.symbol))
  if (!stocks.length) return state === 'loading' ? <Skeleton className={cn('h-96 w-full rounded-3xl', className)} /> : null
  const by = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : key === 'symbol' ? 1 : -1 }))
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Briefcase className="size-5" />Holdings <span className="text-sm font-normal text-muted-foreground">({stocks.length})</span></h3>
        <SearchInput wrapperClassName="ml-auto w-full sm:w-64" className="bg-muted" placeholder="Search stock or sector" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!!graded.length && (
        <div className="mb-3 flex items-start gap-2.5 rounded-2xl bg-muted/60 p-3 text-sm">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0">
            <p><b>{graded.length - weak.length} of {graded.length}</b> of your NIFTY 500 stocks are a <b>Strong company</b> in <Link to="/app/analysis/mine" className="font-semibold underline underline-offset-2">My Analysis</Link>.
              {weak.length ? <> Not Strong now: {weak.map((s) => `${s.symbol} (${GRADES[bySymbol[s.symbol].grade].short})`).join(', ')}.</> : ''}</p>
            {!!dropped.length && <p className="mt-1 font-semibold text-danger">Dropped out of Strong recently: {dropped.map((c) => c.symbol).join(', ')} — check their latest results.</p>}
          </div>
        </div>
      )}
      <Table>
        <THead>
          <TR>
            {COLS.map(([k, l]) => (
              <TH key={k} className={cn(k !== 'symbol' && 'text-right')}>
                <button type="button" onClick={() => by(k)} className={cn('inline-flex items-center gap-1', sort.key === k && 'text-foreground')}>{l}<ArrowDownUp className="size-3 opacity-50" /></button>
              </TH>
            ))}
          </TR>
        </THead>
        <TBody>
          {rows.map((s) => (
            <TR key={s.symbol}>
              <TD><b>{s.symbol}</b><div className="max-w-56 truncate text-[11px] text-muted-foreground">{s.sector} · {s.size}{s.pledged ? ` · ${s.pledged} pledged` : ''}{s.mtf_qty ? ` · ${s.mtf_qty} MTF` : ''}{s.t1_qty ? ` · T1 ${s.t1_qty}` : ''}</div></TD>
              <TD className="text-right tabular-nums">{s.qty}</TD>
              <TD className="text-right tabular-nums">{s.avg.toFixed(2)}</TD>
              <TD className="text-right tabular-nums">{s.ltp.toFixed(2)}</TD>
              <TD className="text-right tabular-nums">{rupees(s.invested)}</TD>
              <TD className="text-right tabular-nums font-semibold">{rupees(s.value)}</TD>
              <TD className="text-right tabular-nums">{s.weight.toFixed(1)}%</TD>
              <TD className="text-right">{s.grade ? <Badge variant={GRADES[s.grade].tone}>{GRADES[s.grade].short}</Badge> : <span className="text-[11px] text-muted-foreground">Not in NIFTY 500</span>}</TD>
              <TD className={cn('text-right tabular-nums', tone(s.pnl))}>{rupees(s.pnl)}</TD>
              <TD className={cn('text-right tabular-nums font-semibold', tone(s.pnl_pct))}>{pct(s.pnl_pct)}</TD>
              <TD className={cn('text-right tabular-nums', tone(s.day_pct))}>{pct(s.day_pct)}</TD>
              <TD className="text-right tabular-nums">{s.from_high == null ? '…' : pct(s.from_high)}</TD>
              <TD className="text-right">{s.above200 == null ? <span className="text-muted-foreground">…</span>
                : <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', s.above200 ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>{s.above200 ? 'Above' : 'Below'}</span>}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
      <p className="mt-2 text-xs text-muted-foreground">{broker === 'Zerodha' ? 'Qty = free + pledged + MTF + T1, the same as Zerodha. P&L is Zerodha’s own figure.' : `Qty = total quantity as ${broker} gives it.`} Weight = share of your total (holdings + funds). “From 52w high” and “200-day avg” fill in once one year of prices is read. “Company check” = the 6 company checks of My Analysis (Strong / Watch / Avoid).</p>
    </Card>
  )
}

import { useMemo, useState } from 'react'
import { ArrowDownUp, Briefcase } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, SearchInput, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { usePortfolio, usePortfolioTrend, rupees } from '@/hooks/usePortfolio'

const pct = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v.toFixed(2)}%`)
const tone = (v) => (v > 0 ? 'text-success' : v < 0 ? 'text-danger' : '')

const COLS = [
  ['symbol', 'Stock'], ['qty', 'Qty'], ['avg', 'Avg price'], ['ltp', 'Price'], ['invested', 'Invested'], ['value', 'Value'],
  ['weight', 'Weight'], ['pnl', 'P&L'], ['pnl_pct', 'P&L %'], ['day_pct', 'Today'], ['from_high', 'From 52w high'], ['above200', '200-day avg'],
]

/* Every stock you hold — sort by any column; search by name. */
export function ZerodhaHoldings({ className }) {
  const { stocks, state } = usePortfolio()
  const { per } = usePortfolioTrend()
  const [sort, setSort] = useState({ key: 'value', dir: -1 })
  const [q, setQ] = useState('')
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return stocks
      .map((s) => ({ ...s, ...(per[s.symbol] || {}) }))
      .filter((s) => !t || s.symbol.toLowerCase().includes(t) || s.company.toLowerCase().includes(t) || s.sector.toLowerCase().includes(t))
      .sort((a, b) => {
        const x = a[sort.key], y = b[sort.key]
        if (typeof x === 'string') return x.localeCompare(y) * sort.dir
        return ((x ?? -1e15) - (y ?? -1e15)) * sort.dir
      })
  }, [stocks, per, sort, q])
  if (!stocks.length) return state === 'loading' ? <Skeleton className={cn('h-96 w-full rounded-3xl', className)} /> : null
  const by = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : key === 'symbol' ? 1 : -1 }))
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Briefcase className="size-5" />Holdings <span className="text-sm font-normal text-muted-foreground">({stocks.length})</span></h3>
        <SearchInput wrapperClassName="ml-auto w-full sm:w-64" className="bg-muted" placeholder="Search stock or sector" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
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
      <p className="mt-2 text-xs text-muted-foreground">Qty = free + pledged + MTF + T1, the same as Zerodha. P&amp;L is Zerodha’s own figure. Weight = share of your total (holdings + funds). “From 52w high” and “200-day avg” fill in once one year of prices is read.</p>
    </Card>
  )
}

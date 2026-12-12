import { Link } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Columns3 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, Checkbox, Popover, PopoverContent, PopoverTrigger, Select, Skeleton } from '@/components/ui'
import { TvLink } from '@/components/common'
import { fmt, tone } from './format'

/* The result table. Sorting and paging happen on the server (all ~2,000
   stocks), so a header click sorts every match, not just this page. */
export function ResultsTable({ sc, optionChainPath = '/app/analysis/option-chain' }) {
  const { result, columns, fields, screen } = sc
  const d = result.data
  const rows = d?.rows || []
  const first = d?.total ? (sc.page - 1) * sc.size + 1 : 0
  const last = Math.min(d?.total || 0, sc.page * sc.size)
  const pages = Math.max(1, Math.ceil((d?.total || 0) / sc.size))

  const Head = ({ k, label, right = true, className }) => (
    <th className={cn('sticky top-0 z-10 whitespace-nowrap border-b border-border bg-card px-3 py-2.5 text-xs font-semibold text-muted-foreground', right ? 'text-right' : 'text-left', className)}>
      <button type="button" onClick={() => sc.sortBy(k)} className={cn('inline-flex items-center gap-1 hover:text-foreground', screen.sort === k && 'text-foreground')}>
        {label}
        {screen.sort === k && (screen.dir === 'desc' ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
      </button>
    </th>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn('relative min-h-0 flex-1 overflow-auto', result.state === 'refreshing' && 'opacity-60 transition-opacity')}>
        <table className="w-full border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 top-0 z-20 border-b border-border bg-card px-3 py-2.5 text-left">
                <span className="flex items-center gap-2">
                  <ColumnPicker sc={sc} />
                  <button type="button" onClick={() => sc.sortBy('symbol')} className={cn('inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground', screen.sort === 'symbol' && 'text-foreground')}>
                    Name{screen.sort === 'symbol' && (screen.dir === 'desc' ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
                  </button>
                </span>
              </th>
              <Head k="sector" label="Sector" right={false} className="hidden min-w-[10rem] md:table-cell" />
              {columns.map((k) => <Head key={k} k={k} label={fields[k]?.label || k} />)}
            </tr>
          </thead>
          <tbody>
            {result.state === 'loading' && Array.from({ length: 8 }).map((_, i) => (
              <tr key={i}><td colSpan={columns.length + 2} className="px-3 py-2"><Skeleton className="h-6" /></td></tr>
            ))}
            {rows.map((r) => (
              <tr key={r.symbol} className="group">
                <td className="sticky left-0 z-[5] w-52 min-w-[11rem] border-b border-border/70 bg-card px-3 py-2.5 group-hover:bg-muted">
                  <div className="flex items-center gap-1">
                    <span className="truncate font-semibold">{r.symbol}</span>
                    <TvLink name={r.symbol} />
                    {r.fno === 'Yes' && (
                      <Link to={`${optionChainPath}?u=${encodeURIComponent(r.symbol)}`} title={`Option chain of ${r.symbol}`}
                        className="shrink-0 rounded-full border border-border px-1.5 py-0.5 text-[10px] font-bold leading-none text-muted-foreground hover:border-foreground hover:text-foreground">F&amp;O</Link>
                    )}
                  </div>
                  <p className="truncate text-xs text-muted-foreground">{r.name}</p>
                </td>
                <td className="hidden min-w-[10rem] max-w-56 border-b border-border/70 px-3 py-2.5 text-xs text-muted-foreground group-hover:bg-muted md:table-cell"><span className="line-clamp-1">{r.sector}</span></td>
                {columns.map((k) => (
                  <td key={k} className={cn('whitespace-nowrap border-b border-border/70 px-3 py-2.5 text-right tabular-nums group-hover:bg-muted', tone(r[k], k), screen.sort === k && 'font-semibold')}>
                    {fmt(r[k], fields[k])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {result.state === 'ok' && !rows.length && (
          <div className="px-4 py-14 text-center">
            <p className="font-semibold">No stock matches all these filters.</p>
            <p className="text-sm text-muted-foreground">Widen a range or remove a filter.</p>
          </div>
        )}
        {result.state === 'error' && <p className="px-4 py-10 text-center text-sm text-danger">{result.error}</p>}
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-2.5 text-xs">
        <span className="text-muted-foreground">Rows</span>
        <Select value={sc.size} onChange={(e) => sc.setSize(+e.target.value)} className="w-20" aria-label="Rows per page">
          {[20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
        </Select>
        <span className="ml-auto tabular-nums text-muted-foreground">{first}–{last} of {(d?.total || 0).toLocaleString('en-IN')}</span>
        <Button size="icon-sm" variant="outline" aria-label="Previous page" disabled={sc.page <= 1} onClick={() => sc.setPage(sc.page - 1)}><ChevronLeft /></Button>
        <span className="tabular-nums font-semibold">{sc.page} / {pages}</span>
        <Button size="icon-sm" variant="outline" aria-label="Next page" disabled={sc.page >= pages} onClick={() => sc.setPage(sc.page + 1)}><ChevronRight /></Button>
      </div>
    </div>
  )
}

/* ⊕ — add a column without filtering on it */
function ColumnPicker({ sc }) {
  const { fields, columns, screen } = sc
  const filterKeys = screen.filters.map((f) => f.key)
  const cats = sc.meta.categories || []
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Choose columns" title="Add or remove columns"
          className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"><Columns3 className="size-4" /></button>
      </PopoverTrigger>
      <PopoverContent className="max-h-[60dvh] w-72 overflow-y-auto p-2">
        <p className="px-2 pb-1 text-xs font-semibold text-muted-foreground">Columns — a filter's column stays while the filter is on</p>
        {cats.map((c) => {
          const list = Object.values(fields).filter((f) => f.cat === c && !['universe', 'sector', 'fno'].includes(f.key))
          if (!list.length) return null
          return (
            <div key={c} className="py-1">
              <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{c}</p>
              {list.map((f) => {
                const locked = filterKeys.includes(f.key) || ['close', 'r1d'].includes(f.key)
                return (
                  <label key={f.key} className={cn('flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm', locked ? 'opacity-60' : 'cursor-pointer hover:bg-muted/60')}>
                    <Checkbox disabled={locked} checked={columns.includes(f.key)} onCheckedChange={() => sc.toggleColumn(f.key)} />
                    {f.label}
                  </label>
                )
              })}
            </div>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

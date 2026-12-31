import { useState } from 'react'
import { FileSpreadsheet, FileStack, Loader2, RefreshCw, Search, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Badge, Button, Card, Input, Label, Select, Switch, Table, TBody, TD, TH, THead, TR } from '@/components/ui'

const pad = (n) => String(n).padStart(2, '0')
const monthRange = (m) => {
  const [y, mo] = m.split('-').map(Number)
  return { start: `${m}-01`, end: `${m}-${pad(new Date(y, mo, 0).getDate())}` }
}
const thisMonth = () => new Date().toISOString().slice(0, 7)
const RES = { win: ['Won', 'text-success'], loss: ['Lost', 'text-danger'], flat: ['Flat', ''], 'no-trade': ['No trade', 'text-muted-foreground'], unchecked: ['Not checkable', 'text-muted-foreground'], 'no-data': ['No price data', 'text-muted-foreground'], pending: ['Waiting', 'text-muted-foreground'] }
const rs = (v) => (v == null ? '—' : `${v < 0 ? '−' : v > 0 ? '+' : ''}₹${Math.abs(Math.round(v)).toLocaleString('en-IN')}`)
const INSTR = [['', 'All instruments'], ['NIFTY', 'Nifty50'], ['BANKNIFTY', 'BankNifty'], ['SENSEX', 'Sensex'], ['STOCK', 'Stocks (F&O)']]

/* Admin Scan Analysis: pick a month or a custom range + filters → Search →
   counts, the list, and two downloads (all reports in one PDF, Excel ledger).
   Props: people [{id,name}], onSearch(q), result {items, summary},
   state, error, onPdf({full}), onExcel(), pdfBusy, onResultsPdf(),
   onCheck(force), job {running, done, total, error}. */
export function ScanAnalysis({ people = [], onSearch, items = [], summary, state, error, onPdf, onExcel, pdfBusy = false, onResultsPdf, onCheck, job, className }) {
  const [mode, setMode] = useState('month')
  const [month, setMonth] = useState(thisMonth)
  const [start, setStart] = useState(`${thisMonth()}-01`)
  const [end, setEnd] = useState(new Date().toISOString().slice(0, 10))
  const [side, setSide] = useState('')
  const [target, setTarget] = useState('')
  const [member, setMember] = useState('')
  const [full, setFull] = useState(true)
  const [xl, setXl] = useState(false)

  const search = (e) => {
    e?.preventDefault()
    const r = mode === 'month' ? monthRange(month) : { start, end }
    onSearch?.({ ...r, side, target, member })
  }
  const excel = async () => { setXl(true); await onExcel?.(); setXl(false) }

  return (
    <div className={cn('space-y-4 lg:space-y-5', className)}>
      <Card className="p-4 sm:p-5">
        <form onSubmit={search} className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label>Period</Label>
            <Select value={mode} onChange={(e) => setMode(e.target.value)} className="w-36" aria-label="Period">
              <option value="month">Month</option><option value="custom">Custom range</option>
            </Select>
          </div>
          {mode === 'month' ? (
            <div className="space-y-1.5"><Label htmlFor="sa-month">Month</Label>
              <Input id="sa-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 w-44 px-4" /></div>
          ) : (
            <>
              <div className="space-y-1.5"><Label htmlFor="sa-from">From</Label>
                <Input id="sa-from" type="date" value={start} onChange={(e) => setStart(e.target.value)} className="h-9 w-44 px-4" /></div>
              <div className="space-y-1.5"><Label htmlFor="sa-to">To</Label>
                <Input id="sa-to" type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="h-9 w-44 px-4" /></div>
            </>
          )}
          <div className="space-y-1.5"><Label>Scan</Label>
            <Select value={side} onChange={(e) => setSide(e.target.value)} className="w-40" aria-label="Scan">
              <option value="">Buying + Selling</option><option value="buying">Buying</option><option value="selling">Selling</option>
            </Select></div>
          <div className="space-y-1.5"><Label>Instrument</Label>
            <Select value={target} onChange={(e) => setTarget(e.target.value)} className="w-40" aria-label="Instrument">
              {INSTR.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select></div>
          <div className="space-y-1.5"><Label>Team member</Label>
            <Select value={member} onChange={(e) => setMember(e.target.value)} className="w-40" aria-label="Team member">
              <option value="">Everyone</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select></div>
          <Button type="submit" variant="ink" disabled={state === 'loading'}>
            {state === 'loading' ? <Loader2 className="animate-spin" /> : <Search />}Search
          </Button>
        </form>
      </Card>

      {state === 'error' && <Alert tone="danger" title={error} />}

      {state === 'ok' && summary && (
        <Card className="p-4 sm:p-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {[['Scans', summary.scans], ['Trades suggested', summary.trades], ['No trade', summary.no_trade],
              ['Won / Lost', `${summary.won} / ${summary.lost}`], ['Hit ratio', summary.hit_ratio != null ? `${summary.hit_ratio}%` : '—'],
              ['Net P&L (before charges)', rs(summary.net_inr), summary.net_inr > 0 ? 'text-success' : summary.net_inr < 0 ? 'text-danger' : '']].map(([k, v, c]) => (
              <div key={k} className="rounded-xl bg-muted/70 px-3 py-2.5"><p className="text-[11px] text-muted-foreground">{k}</p><p className={cn('text-2xl font-bold tabular-nums', c)}>{v}</p></div>
            ))}
            <div className="col-span-2 rounded-xl bg-muted/70 px-3 py-2.5 sm:col-span-3 xl:col-span-6">
              <p className="text-[11px] text-muted-foreground">By instrument · by decision</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {Object.entries(summary.by_instrument || {}).map(([k, v]) => <Badge key={k} variant="neutral">{k} {v}</Badge>)}
                {Object.entries(summary.by_decision || {}).map(([k, v]) => <Badge key={k} variant={k.includes('NO TRADE') ? 'muted' : 'butter'}>{k} {v}</Badge>)}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="default" onClick={() => onPdf?.({ full })} disabled={!items.length || pdfBusy}>
              {pdfBusy ? <Loader2 className="animate-spin" /> : <FileStack />}All reports — one PDF
            </Button>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <Switch checked={full} onCheckedChange={setFull} aria-label="Include the full written analysis" />Include the full written analysis
            </label>
            <Button variant="outline" onClick={excel} disabled={!items.length || xl}>
              {xl ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />}Excel ledger
            </Button>
            <Button variant="ink" onClick={() => onResultsPdf?.()} disabled={!items.length}><Trophy />Results report — PDF</Button>
            <Button variant="outline" onClick={() => onCheck?.(false)} disabled={!items.length || job?.running}>
              {job?.running ? <Loader2 className="animate-spin" /> : <RefreshCw />}Check results now
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {job?.running ? `Checking ${job.done} of ${job.total} scans on real Zerodha prices…`
              : job?.error ? <span className="text-danger">{job.error}</span>
              : 'Results fill in by themselves every weekday at 15:45. Zerodha keeps minute prices only while a contract is live, so check on the same day.'}
            {summary.unchecked > 0 && !job?.running && ` ${summary.unchecked} trade${summary.unchecked === 1 ? '' : 's'} without a result yet.`}
          </p>

          {items.length === 0 ? <p className="mt-6 text-center text-sm text-muted-foreground">No option scans in this period.</p> : (
            <Table wrapperClassName="mt-3">
              <THead><tr><TH>#</TH><TH>Date &amp; time</TH><TH>Scan</TH><TH>Instrument</TH><TH>Decision</TH><TH>Spot</TH><TH>Run by</TH><TH>Result</TH><TH className="text-right">P&amp;L</TH></tr></THead>
              <TBody>
                {items.map((r, i) => {
                  const m = r.meta || {}
                  const d = (m.card?.decision || m.decision || '—')
                  return (
                    <TR key={r.id}>
                      <TD className="text-muted-foreground">{i + 1}</TD>
                      <TD><span className="font-semibold">{r.date}</span> <span className="text-xs text-muted-foreground">{r.time}</span></TD>
                      <TD><Badge variant={m.side === 'selling' ? 'ink' : 'butter'}>{m.side === 'selling' ? 'Selling' : 'Buying'}</Badge></TD>
                      <TD className="font-semibold">{r.title}</TD>
                      <TD className={cn('font-bold', d.includes('NO TRADE') && 'text-muted-foreground')}>{d}</TD>
                      <TD className="tabular-nums">{m.spot != null ? Number(m.spot).toLocaleString('en-IN') : '—'}</TD>
                      <TD>{r.user_name}</TD>
                      <TD>{(() => { const x = m.result; const [l, c] = RES[x?.status] || ['Not checked', 'text-muted-foreground']; return <span title={x?.how || ''}><b className={c}>{l}</b>{x?.how && ['win', 'loss', 'flat'].includes(x.status) && <span className="block text-xs text-muted-foreground">{x.how} · {x.exit_time}</span>}{x?.plain && <span className="block text-xs text-muted-foreground">Without safety exit: {x.plain.how}, <b className={x.plain.pnl_inr > 0 ? 'text-success' : x.plain.pnl_inr < 0 ? 'text-danger' : ''}>{rs(x.plain.pnl_inr)}</b></span>}</span> })()}</TD>
                      <TD className={cn('text-right font-bold tabular-nums', m.result?.pnl_inr > 0 ? 'text-success' : m.result?.pnl_inr < 0 ? 'text-danger' : '')}>{m.result?.pnl_inr != null ? rs(m.result.pnl_inr) : '—'}</TD>
                    </TR>
                  )
                })}
              </TBody>
            </Table>
          )}
        </Card>
      )}
    </div>
  )
}

/* Page 1 of the all-in-one PDF: what is inside, the counts, and an index. */
export function PackCover({ query, summary, items = [], people = [] }) {
  const who = people.find((p) => p.id === query?.member)?.name || 'Everyone'
  const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  return (
    <section className="space-y-5">
      <div className="rounded-2xl bg-hero p-6 text-hero-foreground">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Garuda Pro · Scan Analysis</p>
        <h1 className="mt-1 text-3xl font-bold">Option scan reports</h1>
        <p className="mt-1 text-sm opacity-80">{query ? `${fmt(query.start)} to ${fmt(query.end)}` : ''} · {query?.side ? (query.side === 'selling' ? 'Selling' : 'Buying') : 'Buying + Selling'} · {query?.target || 'All instruments'} · {who}</p>
        <p className="mt-1 text-xs opacity-60">Prepared {new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
      </div>
      {summary && (
        <div className="grid grid-cols-3 gap-2">
          {[['Scans', summary.scans], ['Trades suggested', summary.trades], ['No trade', summary.no_trade]].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-border px-3 py-2"><p className="text-[11px] text-muted-foreground">{k}</p><p className="text-2xl font-bold">{v}</p></div>
          ))}
        </div>
      )}
      <table className="w-full text-xs">
        <thead><tr className="text-left text-muted-foreground"><th className="py-1">#</th><th>Date &amp; time</th><th>Scan</th><th>Instrument</th><th>Decision</th><th>Run by</th></tr></thead>
        <tbody>
          {items.map((r, i) => (
            <tr key={r.id} className="border-t border-border">
              <td className="py-1">{i + 1}</td><td>{r.date} {r.time}</td><td>{r.meta?.side === 'selling' ? 'Selling' : 'Buying'}</td>
              <td className="font-semibold">{r.title}</td><td className="font-semibold">{r.meta?.card?.decision || r.meta?.decision || '—'}</td><td>{r.user_name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

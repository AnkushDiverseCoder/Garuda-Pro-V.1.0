import { Fragment, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { CalendarDays, ExternalLink, FileDown, Loader2, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { pdfFileName, printElement } from '@/lib/pdf'
import { Alert, Button, Card, Checkbox, SearchInput, Select, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { HistoryPrint } from './HistoryPrint'
import { isTrade, monthName, outcome, rupees, SummaryTiles } from './parts'

const INSTR = [['', 'All instruments'], ['NIFTY', 'Nifty50'], ['BANKNIFTY', 'BankNifty'], ['SENSEX', 'Sensex'], ['STOCK', 'Stocks (F&O)']]
const EDGE = { win: 'border-l-success', loss: 'border-l-danger', wait: 'border-l-primary', none: 'border-l-border' }

/* The team's saved scans with filters. Props:
   items, months, members, month, onMonth, onOpen(item), onPdf(item),
   canDelete (Admin), onDelete(ids) → Promise, state, error.
   Light Pro look (owner, 12 Dec 2026): summary tiles, rows grouped by day,
   a coloured edge per result (won green / lost red / waiting butter).
   Download PDF (owner, 1 Jan 2027): the scans shown now, with the same filters. */
export function HistoryList({ items = [], months = [], members = [], month, onMonth, onOpen, onPdf, canDelete = false, onDelete, state, error, className }) {
  const [side, setSide] = useState('')
  const [instr, setInstr] = useState('')
  const [member, setMember] = useState('')
  const [dec, setDec] = useState('')
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState([])
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const paper = useRef(null)

  const rows = useMemo(() => items.filter((r) => {
    const m = r.meta || {}
    if (side && m.side !== side) return false
    if (instr && m.target !== instr) return false
    if (member && r.user_name !== member) return false
    const d = String(m.decision || '')
    if (dec === 'trade' && !isTrade(d)) return false
    if (dec === 'none' && isTrade(d)) return false
    if (q) {
      const hay = `${r.scan_name} ${r.title} ${r.subject} ${d} ${m.headline || ''} ${r.user_name}`.toLowerCase()
      if (!hay.includes(q.toLowerCase())) return false
    }
    return true
  }), [items, side, instr, member, dec, q])

  const sum = useMemo(() => {
    const s = { trades: 0, none: 0, win: 0, loss: 0, wait: 0, pnl: 0 }
    for (const r of rows) {
      const o = outcome(r)
      if (isTrade(String(r.meta?.decision || ''))) s.trades += 1; else s.none += 1
      if (o.k === 'win' || o.k === 'loss') { s[o.k] += 1; s.pnl += Number(o.pnl) || 0 }
      if (o.k === 'wait') s.wait += 1
    }
    s.hit = s.win + s.loss ? Math.round((s.win / (s.win + s.loss)) * 100) : null
    return s
  }, [rows])

  const days = useMemo(() => {
    const out = []
    for (const r of rows) {
      let g = out[out.length - 1]
      if (!g || g.date !== r.date) out.push(g = { date: r.date, rows: [], pnl: 0, checked: 0 })
      g.rows.push(r)
      const o = outcome(r)
      if (o.k === 'win' || o.k === 'loss') { g.pnl += Number(o.pnl) || 0; g.checked += 1 }
    }
    return out
  }, [rows])

  const shown = new Set(rows.map((r) => r.id))
  const sel = picked.filter((id) => shown.has(id))
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const del = async () => { setBusy(true); await onDelete?.(sel); setBusy(false); setPicked([]); setConfirm(false) }
  const cols = canDelete ? 9 : 8

  const filters = [
    side === 'buying' ? 'Buying' : side === 'selling' ? 'Selling' : 'Buying + Selling',
    month ? monthName(month) : 'Every month',
    INSTR.find(([v]) => v === instr)?.[1],
    member || 'Every member',
    dec === 'trade' ? 'Trades only' : dec === 'none' ? 'No trade only' : 'Any decision',
    q && `Search: ${q}`,
  ].filter(Boolean)
  const downloadList = () => {
    flushSync(() => setPrinting(true))             // draw the paper version now, so the print window opens on this click
    const name = pdfFileName('Scan History', side && filters[0], month ? monthName(month).replace(' ', '') : 'All', instr && filters[2].replace(/\s+/g, ''), member)
    setBlocked(!printElement(`Scan History · ${filters[1]}`, paper.current, name))
    setPrinting(false)
  }

  return (
    <div className={cn('space-y-4 lg:space-y-5', className)}>
      <SummaryTiles count={rows.length} month={month} sum={sum} className="grid-cols-2 sm:grid-cols-3 xl:grid-cols-6" />

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-sand-soft/70 p-2.5">
          <div className="inline-flex rounded-full bg-card p-0.5 shadow-soft" role="group" aria-label="Scan">
            {[['', 'All'], ['buying', 'Buying'], ['selling', 'Selling']].map(([v, l]) => (
              <button key={v} type="button" onClick={() => setSide(v)} aria-pressed={side === v}
                className={cn('rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors', side === v ? 'bg-ink text-ink-foreground' : 'text-muted-foreground hover:text-foreground')}>{l}</button>
            ))}
          </div>
          <Select value={month} onChange={(e) => onMonth?.(e.target.value)} aria-label="Month" className="w-44">
            <option value="">Every month</option>
            {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
          </Select>
          <Select value={instr} onChange={(e) => setInstr(e.target.value)} aria-label="Instrument" className="w-40">
            {INSTR.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
          <Select value={member} onChange={(e) => setMember(e.target.value)} aria-label="Team member" className="w-40">
            <option value="">Every member</option>
            {members.map((m) => <option key={m} value={m}>{m}</option>)}
          </Select>
          <Select value={dec} onChange={(e) => setDec(e.target.value)} aria-label="Decision" className="w-36">
            <option value="">Any decision</option><option value="trade">Trades only</option><option value="none">No trade only</option>
          </Select>
          <SearchInput wrapperClassName="w-full sm:w-64 sm:ml-auto" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search stock, decision…" aria-label="Search" />
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{rows.length} report{rows.length === 1 ? '' : 's'}</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-1 rounded bg-success" />won</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-1 rounded bg-danger" />lost</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-1 rounded bg-primary" />waiting for the evening check</span>
          <Button size="sm" variant="outline" className="ml-auto" onClick={downloadList} disabled={!rows.length || state === 'loading'}><FileDown />Download PDF</Button>
          {canDelete && sel.length > 0 && (confirm ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-foreground">Delete {sel.length} report{sel.length > 1 ? 's' : ''} for everyone? This cannot be undone.</span>
              <Button size="sm" variant="danger" onClick={del} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Trash2 />}Yes, delete</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
            </span>
          ) : (
            <Button size="sm" variant="outline" onClick={() => setConfirm(true)}><Trash2 />Delete {sel.length} selected</Button>
          ))}
        </div>

        {blocked && <Alert tone="danger" className="mt-3" title="Your browser blocked the PDF window. Allow pop-ups for this site, then press Download PDF again." />}
        {state === 'loading' && <Skeleton className="mt-3 h-64 w-full rounded-xl" />}
        {(state === 'error' || state === 'offline') && <Alert tone="danger" className="mt-3" title={error} />}
        {state === 'ok' && rows.length === 0 && <p className="mt-6 rounded-2xl bg-muted/50 py-10 text-center text-sm text-muted-foreground">No saved scans match these filters.</p>}
        {rows.length > 0 && (
          <Table wrapperClassName="mt-3">
            <THead><tr>
              {canDelete && <TH className="w-8"><span className="sr-only">Select</span></TH>}
              <TH>Time</TH><TH>Scan</TH><TH>Instrument</TH><TH>Decision</TH><TH>Spot</TH><TH>Run by</TH><TH>Result</TH><TH className="text-right">Report</TH>
            </tr></THead>
            <TBody>
              {days.map((g) => (
                <Fragment key={g.date}>
                  <tr>
                    <td colSpan={cols} className="bg-sand-soft/60 px-3 py-2">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className="flex items-center gap-1.5 font-bold text-foreground"><CalendarDays className="size-3.5" />{g.date}</span>
                        <span className="text-muted-foreground">{g.rows.length} scan{g.rows.length > 1 ? 's' : ''}</span>
                        {g.checked > 0 && <span className={cn('ml-auto rounded-full px-2.5 py-0.5 font-bold text-white', g.pnl >= 0 ? 'bg-success' : 'bg-danger')}>Day {rupees(g.pnl)}</span>}
                      </div>
                    </td>
                  </tr>
                  {g.rows.map((r) => {
                    const m = r.meta || {}
                    const d = String(m.decision || '')
                    const p = m.probs && m.best ? m.probs[m.best] : null
                    const o = outcome(r)
                    return (
                      <TR key={r.id} selected={picked.includes(r.id)}>
                        {canDelete && <TD><Checkbox checked={picked.includes(r.id)} onCheckedChange={() => toggle(r.id)} aria-label="Select report" /></TD>}
                        <TD className={cn('border-l-4', EDGE[o.k])}><p className="font-semibold tabular-nums">{r.time}</p></TD>
                        <TD>
                          <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold', m.side === 'selling' ? 'bg-sand-soft text-sand-foreground ring-1 ring-sand' : 'bg-primary-soft ring-1 ring-primary/50')}>
                            {m.side === 'selling' ? 'Selling' : m.side === 'buying' ? 'Buying' : r.scan_name}
                          </span>
                        </TD>
                        <TD>
                          <span className="flex items-center gap-2">
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-coral-soft text-[10px] font-bold">{String(r.subject || r.title || '?').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()}</span>
                            <span className="font-semibold">{r.title}</span>
                          </span>
                        </TD>
                        <TD>
                          {isTrade(d)
                            ? <span className="inline-block rounded-lg bg-primary-soft px-2 py-0.5 font-bold">{d}</span>
                            : <span className="inline-block rounded-lg bg-muted px-2 py-0.5 font-semibold text-muted-foreground">{d || '—'}</span>}
                          {p != null && (
                            <span className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, p)}%` }} /></span>{p}%
                            </span>
                          )}
                        </TD>
                        <TD className="tabular-nums">{m.spot != null ? Number(m.spot).toLocaleString('en-IN') : '—'}</TD>
                        <TD><span className="rounded-full bg-muted/70 px-2.5 py-0.5 text-xs">{r.user_name}</span></TD>
                        <TD title={o.how || ''}>
                          {o.k === 'win' || o.k === 'loss'
                            ? <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold text-white', o.k === 'win' ? 'bg-success' : 'bg-danger')}>{o.k === 'win' ? '▲ Won' : '▼ Lost'}{o.pnl != null ? ` ${rupees(o.pnl)}` : ''}</span>
                            : o.k === 'wait'
                              ? <span className="whitespace-nowrap rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold">after 15:45</span>
                              : <span className="text-xs text-muted-foreground">{o.label}</span>}
                        </TD>
                        <TD className="text-right">
                          <span className="inline-flex gap-1.5">
                            <Button size="sm" variant="ink" onClick={() => onOpen?.(r)}><ExternalLink />Open</Button>
                            <Button size="sm" variant="outline" onClick={() => onPdf?.(r)}><FileDown />PDF</Button>
                          </span>
                        </TD>
                      </TR>
                    )
                  })}
                </Fragment>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      {printing && (
        <div aria-hidden className="pointer-events-none fixed left-[-10000px] top-0 w-[1100px]">
          <div ref={paper}><HistoryPrint days={days} count={rows.length} sum={sum} month={month} filters={filters} /></div>
        </div>
      )}
    </div>
  )
}

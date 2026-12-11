import { useMemo, useState } from 'react'
import { ExternalLink, Loader2, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Badge, Button, Card, Checkbox, SearchInput, Select, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'

const INSTR = [['', 'All instruments'], ['NIFTY', 'Nifty50'], ['BANKNIFTY', 'BankNifty'], ['SENSEX', 'Sensex'], ['STOCK', 'Stocks (F&O)']]
const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

/* The team's saved scans with filters. Props:
   items, months, members, month, onMonth, onOpen(item), onPdf(item),
   canDelete (Admin), onDelete(ids) → Promise, state, error. */
export function HistoryList({ items = [], months = [], members = [], month, onMonth, onOpen, onPdf, canDelete = false, onDelete, state, error, className }) {
  const [side, setSide] = useState('')
  const [instr, setInstr] = useState('')
  const [member, setMember] = useState('')
  const [dec, setDec] = useState('')
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState([])
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  const rows = useMemo(() => items.filter((r) => {
    const m = r.meta || {}
    if (side && m.side !== side) return false
    if (instr && m.target !== instr) return false
    if (member && r.user_name !== member) return false
    const d = String(m.decision || '')
    if (dec === 'trade' && (!d || d.includes('NO TRADE'))) return false
    if (dec === 'none' && !d.includes('NO TRADE')) return false
    if (q) {
      const hay = `${r.scan_name} ${r.title} ${r.subject} ${d} ${m.headline || ''} ${r.user_name}`.toLowerCase()
      if (!hay.includes(q.toLowerCase())) return false
    }
    return true
  }), [items, side, instr, member, dec, q])

  const shown = new Set(rows.map((r) => r.id))
  const sel = picked.filter((id) => shown.has(id))
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const del = async () => { setBusy(true); await onDelete?.(sel); setBusy(false); setPicked([]); setConfirm(false) }

  return (
    <Card className={cn('p-4 sm:p-5', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={month} onChange={(e) => onMonth?.(e.target.value)} aria-label="Month" className="w-44">
          <option value="">Every month</option>
          {months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
        </Select>
        <Select value={side} onChange={(e) => setSide(e.target.value)} aria-label="Scan" className="w-36">
          <option value="">Buying + Selling</option><option value="buying">Buying</option><option value="selling">Selling</option>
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

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span>{rows.length} report{rows.length === 1 ? '' : 's'}</span>
        {canDelete && sel.length > 0 && (confirm ? (
          <span className="ml-auto flex flex-wrap items-center gap-2">
            <span className="font-semibold text-foreground">Delete {sel.length} report{sel.length > 1 ? 's' : ''} for everyone? This cannot be undone.</span>
            <Button size="sm" variant="danger" onClick={del} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Trash2 />}Yes, delete</Button>
            <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button>
          </span>
        ) : (
          <Button size="sm" variant="outline" className="ml-auto" onClick={() => setConfirm(true)}><Trash2 />Delete {sel.length} selected</Button>
        ))}
      </div>

      {state === 'loading' && <Skeleton className="mt-3 h-64 w-full rounded-xl" />}
      {(state === 'error' || state === 'offline') && <Alert tone="danger" className="mt-3" title={error} />}
      {state === 'ok' && rows.length === 0 && <p className="mt-6 text-center text-sm text-muted-foreground">No saved scans match.</p>}
      {rows.length > 0 && (
        <Table wrapperClassName="mt-2">
          <THead><tr>
            {canDelete && <TH className="w-8"><span className="sr-only">Select</span></TH>}
            <TH>Date &amp; time</TH><TH>Scan</TH><TH>Instrument</TH><TH>Decision</TH><TH>Spot</TH><TH>Run by</TH><TH>Result</TH><TH className="text-right">Report</TH>
          </tr></THead>
          <TBody>
            {rows.map((r) => {
              const m = r.meta || {}
              const d = String(m.decision || '')
              const p = m.probs && m.best ? m.probs[m.best] : null
              return (
                <TR key={r.id} selected={picked.includes(r.id)}>
                  {canDelete && <TD><Checkbox checked={picked.includes(r.id)} onCheckedChange={() => toggle(r.id)} aria-label="Select report" /></TD>}
                  <TD><p className="font-semibold">{r.date}</p><p className="text-xs text-muted-foreground">{r.time}</p></TD>
                  <TD><Badge variant={m.side === 'selling' ? 'ink' : 'butter'}>{m.side === 'selling' ? 'Selling' : m.side === 'buying' ? 'Buying' : r.scan_name}</Badge></TD>
                  <TD className="font-semibold">{r.title}</TD>
                  <TD>
                    <p className={cn('font-bold', !d || d.includes('NO TRADE') ? 'text-muted-foreground' : '')}>{d || '—'}</p>
                    {p != null && <p className="text-xs text-muted-foreground">{p}% probability</p>}
                  </TD>
                  <TD className="tabular-nums">{m.spot != null ? Number(m.spot).toLocaleString('en-IN') : '—'}</TD>
                  <TD>{r.user_name}</TD>
                  <TD>{(() => {
                    const x = m.result
                    if (!x) return <span className="text-xs text-muted-foreground">{d && !d.includes('NO TRADE') ? 'after 15:45' : '—'}</span>
                    if (x.status === 'win' || x.status === 'loss') return <b className={x.status === 'win' ? 'text-success' : 'text-danger'}>{x.status === 'win' ? 'Won' : 'Lost'} {x.pnl_inr != null ? `${x.pnl_inr > 0 ? '+' : '−'}₹${Math.abs(x.pnl_inr).toLocaleString('en-IN')}` : ''}</b>
                    return <span className="text-xs text-muted-foreground" title={x.how}>{x.status === 'no-trade' ? 'No trade' : x.status === 'flat' ? 'Flat' : 'Not checked'}</span>
                  })()}</TD>
                  <TD className="text-right">
                    <span className="inline-flex gap-1.5">
                      <Button size="sm" variant="ink" onClick={() => onOpen?.(r)}><ExternalLink />Open</Button>
                      <Button size="sm" variant="outline" onClick={() => onPdf?.(r)}>PDF</Button>
                    </span>
                  </TD>
                </TR>
              )
            })}
          </TBody>
        </Table>
      )}
    </Card>
  )
}

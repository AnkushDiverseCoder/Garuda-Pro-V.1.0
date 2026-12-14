import { useEffect, useRef, useState } from 'react'
import { FileSpreadsheet, Plug, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Select } from '@/components/ui'
import { journalImportFile, journalImportZerodha } from '@/hooks/useJournal'
import { useBroker } from '@/hooks/useBroker'
import { inr, num } from '@/lib/journal'

/* Import trades: today's executed Zerodha trades, or any broker's tradebook
   (CSV / Excel). Nothing is saved until the user reviews the rows.
   Each row is marked Scan trade (matches a team scan of that day — same index,
   strike and CE/PE) or My own trade; the member can change it.
   onApply(rows, style) → { added, closed } or { error }. */
export function JournalImport({ open, onOpenChange, onApply }) {
  const [rows, setRows] = useState(null)
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')
  const [style, setStyle] = useState('Intraday')
  const [done, setDone] = useState(null)
  const file = useRef(null)
  useEffect(() => { if (open) { setRows(null); setNote(''); setErr(''); setDone(null) } }, [open])
  const take = (r) => {
    if (!r || r._offline) { setErr('The Garuda server is not reachable.'); return }
    if (r._error || r.error) { setErr(r._error || r.error); return }
    setRows(r.preview || []); setNote(r.note || ''); setErr('')
  }
  const { label: brokerName } = useBroker()   // Zerodha or Dhan (14 Dec 2026)
  const fromZerodha = async () => { setBusy('z'); take(await journalImportZerodha()); setBusy('') }
  const fromFile = async (f) => { if (!f) return; setBusy('f'); take(await journalImportFile(f, f.name.toLowerCase().includes('zerodha') ? 'Zerodha' : f.name.toLowerCase().includes('dhan') ? 'Dhan' : 'Tradebook')); setBusy('') }
  const setKind = (i, kind) => setRows((x) => x.map((r, j) => (j === i ? { ...r, kind } : r)))
  const save = async () => {
    setBusy('s')
    const r = await onApply?.(rows.map((x) => (x.kind === 'scan' && x.scan_id ? x : { ...x, scan_id: null })), style)
    setBusy('')
    if (r?.error) setErr(r.error); else setDone(r)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-[min(64rem,calc(100%-2rem))] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import trades</DialogTitle>
          <DialogDescription>Rows that exit a trade you already have open will close it; the rest become new trades. Check them before saving.</DialogDescription>
        </DialogHeader>
        {done ? (
          <Alert tone="success" title={`Saved: ${done.added} new trade${done.added === 1 ? '' : 's'}, ${done.closed} open trade${done.closed === 1 ? '' : 's'} closed.`}>Open each one to add your emotion, mistakes and notes.</Alert>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={fromZerodha} disabled={!!busy} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left shadow-soft transition hover:border-primary hover:bg-primary-soft disabled:opacity-60">
                <span className="flex size-10 items-center justify-center rounded-full bg-ink text-primary"><Plug className="size-5" /></span>
                <span><b className="block text-sm">{busy === 'z' ? `Reading ${brokerName}…` : `Today's ${brokerName} trades`}</b><span className="text-xs text-muted-foreground">Executed orders from your connected account</span></span>
              </button>
              <button type="button" onClick={() => file.current?.click()} disabled={!!busy} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 text-left shadow-soft transition hover:border-primary hover:bg-primary-soft disabled:opacity-60">
                <span className="flex size-10 items-center justify-center rounded-full bg-ink text-primary"><FileSpreadsheet className="size-5" /></span>
                <span><b className="block text-sm">{busy === 'f' ? 'Reading file…' : 'Upload a tradebook'}</b><span className="text-xs text-muted-foreground">CSV or Excel from Zerodha Console, Dhan, Angel…</span></span>
              </button>
              <input ref={file} type="file" accept=".csv,.xlsx,.xls" hidden onChange={(e) => { fromFile(e.target.files?.[0]); e.target.value = '' }} />
            </div>
            {err && <Alert tone="danger" title={err} />}
            {rows && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">{note}</p>
                  <Select value={style} onChange={(e) => setStyle(e.target.value)} aria-label="Style for new trades" className="w-40">
                    {['Intraday', 'Swing', 'Positional', 'Delivery'].map((s) => <option key={s} value={s}>Save as {s}</option>)}
                  </Select>
                </div>
                {!rows.length ? <p className="py-6 text-center text-sm text-muted-foreground">Nothing to import.</p> : (
                  <div className="overflow-x-auto rounded-2xl border border-border">
                    <table className="w-full min-w-[860px] text-xs">
                      <thead><tr className="border-b border-border text-left text-muted-foreground [&>th]:px-3 [&>th]:py-2 [&>th]:font-semibold"><th>Symbol</th><th>Side</th><th>Qty</th><th>Price</th><th>Exit</th><th>What happens</th><th>Type</th><th /></tr></thead>
                      <tbody>
                        {rows.map((r, i) => (
                          <tr key={i} className="border-b border-border/50 [&>td]:px-3 [&>td]:py-2">
                            <td className="font-semibold">{r.symbol}</td>
                            <td className={cn('font-bold', r.direction === 'Long' ? 'text-success' : 'text-danger')}>{r.direction === 'Long' ? 'BUY' : 'SELL'}</td>
                            <td className="tabular-nums">{num(r.qty, 0)}</td>
                            <td className="tabular-nums">{r.action === 'close' ? '—' : num(r.entry_price)}</td>
                            <td className="tabular-nums">{r.action === 'close' ? num(r.entry_price) : r.exit_price != null ? num(r.exit_price) : '—'}</td>
                            <td><span className={cn('rounded-full px-2 py-0.5 font-semibold', r.action === 'close' ? 'bg-primary-soft' : 'bg-muted')}>{r.action === 'close' ? 'Closes' : 'New'}</span> <span className="text-muted-foreground">{r.match_text}</span>
                              {r.exit_price != null && <span className="ml-1 font-semibold">({inr((r.exit_price - r.entry_price) * r.qty * (r.direction === 'Long' ? 1 : -1), { sign: true })})</span>}</td>
                            <td>
                              {r.action === 'close' ? <span className="text-muted-foreground">—</span> : r.scan_id ? (
                                <div className="space-y-0.5">
                                  <Select value={r.kind || 'scan'} onChange={(e) => setKind(i, e.target.value)} aria-label="Trade type" className="h-8 w-36 text-xs">
                                    <option value="scan">Scan trade</option><option value="own">My own trade</option>
                                  </Select>
                                  {r.kind !== 'own' && <p className="max-w-[12rem] truncate text-[10px] text-muted-foreground" title={r.scan_label}>{r.scan_label}</p>}
                                </div>
                              ) : <span className="whitespace-nowrap rounded-full bg-muted px-2 py-0.5 font-semibold">My own trade</span>}
                            </td>
                            <td><Button size="icon-sm" variant="ghost" className="text-danger" title="Leave this row out" onClick={() => setRows((x) => x.filter((_, j) => j !== i))}><Trash2 /></Button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange?.(false)}>{done ? 'Done' : 'Cancel'}</Button>
          {!done && <Button variant="ink" disabled={!rows?.length || !!busy} onClick={save}>{busy === 's' ? 'Saving…' : `Save ${rows?.length || 0} row${rows?.length === 1 ? '' : 's'}`}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

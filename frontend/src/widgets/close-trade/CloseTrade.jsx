import { useEffect, useMemo, useState } from 'react'
import { cn } from '@/lib/utils'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label } from '@/components/ui'
import { inr, num, plTone } from '@/lib/journal'

const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const PARTS = [['All', 1], ['Half', 0.5], ['A third', 1 / 3]]

/* Close an open trade: exit price per leg, exit time, and all of it or a part
   (the closed part becomes its own trade). onConfirm(body) → '' or error. */
export function CloseTrade({ trade, open, onOpenChange, onConfirm }) {
  const [exits, setExits] = useState([])
  const [at, setAt] = useState('')
  const [part, setPart] = useState(1)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (open && trade) { setExits(trade.legs.map(() => '')); setAt(nowLocal()); setPart(1); setErr('') } }, [open, trade])
  const gross = useMemo(() => {
    if (!trade || exits.some((x) => x === '')) return null
    return trade.legs.reduce((a, l, i) => a + (Number(exits[i]) - l.entry) * l.qty * part * (l.side === 'BUY' ? 1 : -1), 0)
  }, [trade, exits, part])
  if (!trade) return null
  const go = async () => {
    setBusy(true); setErr('')
    const e = await onConfirm?.({ exits: exits.map(Number), exit_at: at, part: part === 1 ? null : part })
    setBusy(false)
    if (e) setErr(e); else onOpenChange?.(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Close {trade.underlying}</DialogTitle>
          <DialogDescription>Exit price for every leg. Charges are worked out again for the exit.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            {trade.legs.map((l, i) => (
              <div key={i} className="grid grid-cols-[1fr_120px] items-center gap-3">
                <div className="text-sm">
                  <span className={cn('mr-1 font-bold', l.side === 'SELL' ? 'text-danger' : 'text-success')}>{l.side}</span>
                  {num(l.qty, 0)} × {l.symbol}<span className="text-muted-foreground"> @ {num(l.entry)}</span>
                </div>
                <Input autoFocus={i === 0} inputMode="decimal" placeholder="Exit ₹" value={exits[i] ?? ''} onChange={(e) => setExits((x) => x.map((v, j) => (j === i ? e.target.value : v)))} />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label className="text-xs">Exit time</Label><Input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} /></div>
            <div className="space-y-1">
              <Label className="text-xs">How much to close</Label>
              <div className="flex gap-1">{PARTS.map(([k, v]) => (
                <button key={k} type="button" onClick={() => setPart(v)} className={cn('flex-1 rounded-full border px-2 py-2 text-xs font-semibold', part === v ? 'border-ink bg-ink text-ink-foreground' : 'border-border bg-card')}>{k}</button>
              ))}</div>
            </div>
          </div>
          <div className="rounded-2xl bg-muted/60 px-4 py-3 text-sm">
            P&L before charges: <b className={cn('tabular-nums', plTone(gross))}>{gross != null ? inr(gross, { sign: true }) : '—'}</b>
            {part !== 1 && <span className="text-muted-foreground"> · the rest stays open</span>}
          </div>
        </div>
        <DialogFooter>
          {err && <span className="self-center text-xs font-semibold text-danger">{err}</span>}
          <Button variant="outline" onClick={() => onOpenChange?.(false)}>Cancel</Button>
          <Button variant="ink" disabled={busy || exits.some((x) => x === '')} onClick={go}>{busy ? 'Closing…' : 'Close trade'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label } from '@/components/ui'
import { inr } from '@/lib/journal'

/* My trading capital + the most I allow myself to risk on one trade
   (owner: 2%). onSave({capital, risk_pct}) → '' or error. */
export function RiskSettings({ open, onOpenChange, settings, onSave }) {
  const [cap, setCap] = useState('')
  const [pct, setPct] = useState('2')
  const [err, setErr] = useState('')
  useEffect(() => { if (open) { setCap(settings?.capital ?? ''); setPct(String(settings?.risk_pct ?? 2)); setErr('') } }, [open, settings])
  const limit = Number(cap) > 0 ? (Number(cap) * Number(pct || 2)) / 100 : null
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ShieldCheck className="size-5" />Risk settings</DialogTitle>
          <DialogDescription>Every trade is checked against this. A trade that risks more is flagged in red.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1"><Label className="text-xs">My trading capital ₹</Label><Input inputMode="decimal" value={cap} onChange={(e) => setCap(e.target.value)} placeholder="e.g. 500000" /></div>
          <div className="space-y-1"><Label className="text-xs">Max risk per trade %</Label><Input inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} /></div>
        </div>
        <p className="mt-3 rounded-2xl bg-primary-soft px-4 py-3 text-sm">{limit ? <>Most you should lose on one trade: <b>{inr(limit)}</b></> : 'Enter your capital to set the limit.'}</p>
        <DialogFooter>
          {err && <span className="self-center text-xs font-semibold text-danger">{err}</span>}
          <Button variant="outline" onClick={() => onOpenChange?.(false)}>Cancel</Button>
          <Button variant="ink" onClick={async () => { const e = await onSave?.({ capital: cap, risk_pct: pct }); if (e) setErr(e); else onOpenChange?.(false) }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

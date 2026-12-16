import { useEffect, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label } from '@/components/ui'
import { inr } from '@/lib/journal'

/* My trading capital + the most I allow myself to risk on one trade
   (owner: 2%) + my daily rules (empty = no rule).
   onSave({capital, risk_pct, max_trades, max_losses, max_day_loss}) → '' or error. */
const RULES = [['max_trades', 'Max trades a day', 'e.g. 3'], ['max_losses', 'Stop after losses', 'e.g. 2'], ['max_day_loss', 'Max loss a day ₹', 'e.g. 5000']]
export function RiskSettings({ open, onOpenChange, settings, onSave }) {
  const [cap, setCap] = useState('')
  const [pct, setPct] = useState('2')
  const [err, setErr] = useState('')
  const [rules, setRules] = useState({})
  useEffect(() => {
    if (!open) return
    setCap(settings?.capital ?? ''); setPct(String(settings?.risk_pct ?? 2)); setErr('')
    setRules(Object.fromEntries(RULES.map(([k]) => [k, settings?.[k] ?? ''])))
  }, [open, settings])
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
        <p className="mt-4 text-sm font-semibold">Daily rules</p>
        <p className="text-xs text-muted-foreground">Leave a box empty for no rule. The journal warns you when a rule is reached, and Insights counts the days you traded on.</p>
        <div className="mt-2 grid grid-cols-3 gap-3">
          {RULES.map(([k, label, ph]) => (
            <div key={k} className="space-y-1"><Label className="text-xs">{label}</Label><Input inputMode="decimal" value={rules[k] ?? ''} placeholder={ph} onChange={(e) => setRules((x) => ({ ...x, [k]: e.target.value }))} /></div>
          ))}
        </div>
        <DialogFooter>
          {err && <span className="self-center text-xs font-semibold text-danger">{err}</span>}
          <Button variant="outline" onClick={() => onOpenChange?.(false)}>Cancel</Button>
          <Button variant="ink" onClick={async () => { const e = await onSave?.({ capital: cap, risk_pct: pct, ...rules }); if (e) setErr(e); else onOpenChange?.(false) }}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

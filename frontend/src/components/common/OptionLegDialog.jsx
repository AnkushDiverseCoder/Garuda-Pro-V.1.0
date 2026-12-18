import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label, Select } from '@/components/ui'
import { closeLeg, saveLeg } from '@/hooks/useMyStocks'

/* My Analysis Part 3B: record an option leg against a stock I hold (a call I SOLD or a put I BOUGHT),
   or close one (bought back / sold / expired). `start` fills the form from an idea; `closing` = the leg to close. */
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

export function OptionLegDialog({ open, onOpenChange, stockId, symbol, start, closing, onSaved }) {
  const [f, setF] = useState({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!open) return
    const s = start || {}
    setF(closing ? { price: '', date: today() } : {
      leg: s.type === 'PE' ? 'buy-PE' : 'sell-CE', strike: s.strike ?? '', expiry: s.expiry || '',
      price: s.price != null ? String(Math.round(s.price * 100) / 100) : '', lots: s.lots ?? 1, lot: s.lot ?? '', date: today(),
    })
    setErr('')
  }, [open, start, closing])
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }))

  const save = async () => {
    setBusy(true); setErr('')
    let res
    if (closing) res = await closeLeg(stockId, closing.id, { price: f.price === '' ? 0 : Number(f.price), date: f.date })
    else {
      const [side, type] = f.leg.split('-')
      if (!(Number(f.strike) > 0) || !f.expiry || !(Number(f.price) >= 0) || !(Number(f.lots) > 0) || !(Number(f.lot) > 0)) {
        setBusy(false); return setErr('Please fill in strike, expiry, premium, lots and lot size.')
      }
      res = await saveLeg(stockId, { side, type, strike: Number(f.strike), expiry: f.expiry, price: Number(f.price), lots: Number(f.lots), lot: Number(f.lot), date: f.date })
    }
    setBusy(false)
    if (res.error) return setErr(res.error)
    onOpenChange(false); onSaved?.()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{closing ? `Close ${symbol} ${closing.strike} ${closing.type}` : `Record an option on ${symbol}`}</DialogTitle>
          <DialogDescription>{closing ? 'The price you bought it back (call) or sold it (put) at. Leave it empty if it expired worthless.' : 'Only a record — the app never places orders. The next steps for this option come after each close.'}</DialogDescription>
        </DialogHeader>
        {closing ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label htmlFor="ol-px">Price (₹)</Label><Input id="ol-px" type="number" inputMode="decimal" min="0" step="0.05" value={f.price ?? ''} onChange={set('price')} autoFocus /></div>
            <div className="space-y-1"><Label htmlFor="ol-cd">Date</Label><Input id="ol-cd" type="date" max={today()} value={f.date || ''} onChange={set('date')} /></div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2 space-y-1">
              <Label htmlFor="ol-leg">What I did</Label>
              <Select id="ol-leg" value={f.leg || 'sell-CE'} onChange={set('leg')} className="w-full">
                <option value="sell-CE">Sold a call (covered call / collar)</option>
                <option value="buy-PE">Bought a put (protection / collar)</option>
              </Select>
            </div>
            <div className="space-y-1"><Label htmlFor="ol-k">Strike</Label><Input id="ol-k" type="number" inputMode="decimal" value={f.strike ?? ''} onChange={set('strike')} /></div>
            <div className="space-y-1"><Label htmlFor="ol-e">Expiry</Label><Input id="ol-e" type="date" min={today()} value={f.expiry || ''} onChange={set('expiry')} /></div>
            <div className="space-y-1"><Label htmlFor="ol-p">Premium a share (₹)</Label><Input id="ol-p" type="number" inputMode="decimal" min="0" step="0.05" value={f.price ?? ''} onChange={set('price')} /></div>
            <div className="space-y-1"><Label htmlFor="ol-d">Date</Label><Input id="ol-d" type="date" max={today()} value={f.date || ''} onChange={set('date')} /></div>
            <div className="space-y-1"><Label htmlFor="ol-l">Lots</Label><Input id="ol-l" type="number" inputMode="numeric" min="1" step="1" value={f.lots ?? ''} onChange={set('lots')} /></div>
            <div className="space-y-1"><Label htmlFor="ol-ls">Lot size</Label><Input id="ol-ls" type="number" inputMode="numeric" min="1" step="1" value={f.lot ?? ''} onChange={set('lot')} /></div>
          </div>
        )}
        {err && <p className="mt-3 text-sm text-danger" role="alert">{err}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy && <Loader2 className="animate-spin" />}{closing ? 'Close it' : 'Save'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

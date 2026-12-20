import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label, Select, Switch, Textarea } from '@/components/ui'
import { ENTRY_PAIRS, GFS_PAIR, REV_PAIR } from '@/hooks/useEntryScan'
import { saveMyStock, suggestStop } from '@/hooks/useMyStocks'

/* Add a bought stock to My Analysis → Part 3, or edit one.
   `start` = values to fill in (from a Part 2 ENTRY card: symbol, pair, kind, buy_date, price, stop).
   `edit` = an existing row (its id is used). onSaved(row) after a good save.
   Old holding (bought earlier, e.g. picked from Zerodha): the rules start from today, the stop may be
   above the buy price; Cash / MTF says how it was paid for. */
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
const rs = (v) => `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

export function MyStockDialog({ open, onOpenChange, start, edit, onSaved }) {
  const [f, setF] = useState({})
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState(null)
  const fixed = !!(edit || start?.symbol)

  useEffect(() => {
    if (!open) return
    const s = edit || start || {}
    setF({
      symbol: s.symbol || '', pair: s.pair || (s.old ? 'mw' : 'wd'), kind: s.kind || '', buy_date: (s.buy_date || today()).slice(0, 10),
      price: s.price != null ? String(Math.round(s.price * 100) / 100) : '', qty: s.qty != null ? String(s.qty) : '',
      stop: s.stop != null ? String(Math.round(s.stop * 100) / 100) : '', note: s.note || '',
      old: !!s.old, funding: s.funding || 'cash', addon: !!s.addon, rsi: s.rsi || 9,
    })
    setErr(''); setHint(null)
  }, [open, edit, start])

  // a stock typed by hand: suggest the stop from the Part 2 rule (2nd swing low)
  useEffect(() => {
    if (!open || edit || start?.stop || !f.symbol || f.symbol.length < 2) { setHint(null); return undefined }
    const id = setTimeout(async () => setHint(await suggestStop(f.symbol.trim().toUpperCase(), f.pair)), 500)
    return () => clearTimeout(id)
  }, [open, edit, start, f.symbol, f.pair])

  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }))
  const save = async () => {
    const price = Number(f.price), stop = Number(f.stop), qty = Number(f.qty)
    if (!f.symbol.trim()) return setErr('Please type the NSE symbol.')
    if (!(price > 0) || !(qty > 0) || !(stop > 0)) return setErr('Please fill in buy price, quantity and stop.')
    if (!f.old && stop >= price) return setErr('The stop must be below your buy price.')
    if (f.old && hint?.found && stop >= hint.close) return setErr(`The stop must be below today's price ${rs(hint.close)}.`)
    setBusy(true); setErr('')
    const body = { ...f, symbol: f.symbol.trim().toUpperCase(), price, qty, stop, rsi: Number(f.rsi) === 14 ? 14 : 9 }
    if (start?.buy_date && start.buy_date.length > 10 && body.buy_date === start.buy_date.slice(0, 10)) body.buy_date = start.buy_date
    const res = await saveMyStock(body, edit?.id)
    setBusy(false)
    if (res.error) return setErr(res.error)
    onOpenChange(false)
    onSaved?.(res.row)
  }
  const ref = f.old ? (hint?.found ? hint.close : edit?.start_price) : Number(f.price)  // the plan is measured from here
  const risk = ref - Number(f.stop)
  const show = ref > 0 && Number(f.stop) > 0 && risk > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{edit ? `Edit ${edit.symbol}` : start?.addon ? `Add-on: I bought more ${start.symbol}` : start?.old ? `Add ${start.symbol} (held from before)` : start?.symbol ? `I bought ${start.symbol}` : 'Add a stock I bought'}</DialogTitle>
          <DialogDescription>After each close the app tells you the next step for this stock: hold, exit or book profit.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 space-y-1 sm:col-span-1">
            <Label htmlFor="ms-sym">NSE symbol</Label>
            <Input id="ms-sym" value={f.symbol || ''} onChange={set('symbol')} disabled={fixed} placeholder="e.g. ITC" autoCapitalize="characters" />
          </div>
          <div className="col-span-2 space-y-1 sm:col-span-1">
            <Label htmlFor="ms-pair">Which timeframe pair guides it</Label>
            <Select id="ms-pair" value={f.pair || 'wd'} onChange={set('pair')} className="w-full">
              {[...ENTRY_PAIRS, REV_PAIR, GFS_PAIR].map((p) => <option key={p.key} value={p.key}>{p.label} · {p.tf}</option>)}
            </Select>
            {f.pair === 'gfs' && (
              <Select aria-label="RSI setting" value={String(f.rsi || 9)} onChange={set('rsi')} className="mt-1 w-full">
                <option value="9">RSI 9 (default)</option>
                <option value="14">RSI 14</option>
              </Select>
            )}
          </div>
          <div className="col-span-2 space-y-2 rounded-xl bg-muted/60 p-3">
            <Label className="flex items-center gap-2"><Switch checked={!!f.old} onCheckedChange={(v) => setF((o) => ({ ...o, old: v }))} />Old holding (bought earlier)</Label>
            {f.old && <p className="text-xs text-muted-foreground">Your buy price is used only for P&amp;L. The rules start from today, so old price history cannot give a false exit. The stop may be above your buy price — that protects part of the profit.</p>}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span>Paid with</span>
              <Select aria-label="Paid with" value={f.funding || 'cash'} onChange={set('funding')}>
                <option value="cash">Cash (my own money)</option>
                <option value="mtf">MTF (Zerodha margin funding)</option>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="ms-date">{f.old ? 'Buy date (about)' : 'Buy date'}</Label>
            <Input id="ms-date" type="date" max={today()} value={f.buy_date || ''} onChange={set('buy_date')} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ms-price">{f.old ? 'Average buy price (₹)' : 'Buy price (₹)'}</Label>
            <Input id="ms-price" type="number" inputMode="decimal" min="0" step="0.05" value={f.price || ''} onChange={set('price')} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ms-qty">Quantity (shares)</Label>
            <Input id="ms-qty" type="number" inputMode="numeric" min="1" step="1" value={f.qty || ''} onChange={set('qty')} autoFocus={fixed && !edit} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="ms-stop">Stop (₹)</Label>
            <Input id="ms-stop" type="number" inputMode="decimal" min="0" step="0.05" value={f.stop || ''} onChange={set('stop')} />
          </div>
          {hint?.found && (
            <p className="col-span-2 text-xs text-muted-foreground">
              Suggested stop: 2nd swing low <button type="button" className="font-semibold text-foreground underline" onClick={() => setF((o) => ({ ...o, stop: String(Math.round(hint.stop * 100) / 100) }))}>{rs(hint.stop)}</button>
              {hint.nearest !== hint.stop && <> · nearest swing low {rs(hint.nearest)}</>} (close {rs(hint.close)} on {new Date(`${hint.as_of}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })}).
            </p>
          )}
          {!fixed && f.symbol?.length > 1 && hint && !hint.found && <p className="col-span-2 text-xs text-muted-foreground">No price history on the server for this stock yet — type your stop (usually the 2nd swing low below your buy price).</p>}
          {show && (
            <p className="col-span-2 rounded-xl bg-muted/60 p-2 text-xs tabular-nums">
              {f.old && <>From today’s price {rs(ref)}: </>}Risk {rs(risk)} a share ({(risk / ref * 100).toFixed(1)}%){Number(f.qty) > 0 && <> · total <b>{rs(risk * Number(f.qty))}</b></>}
              {' '}· 1:1 {rs(ref + risk)} · 1:3 <b className="text-success">{rs(ref + 3 * risk)}</b> · 1:5 <b className="text-success">{rs(ref + 5 * risk)}</b>
            </p>
          )}
          <div className="col-span-2 space-y-1">
            <Label htmlFor="ms-note">Note (optional)</Label>
            <Textarea id="ms-note" rows={2} value={f.note || ''} onChange={set('note')} maxLength={300} />
          </div>
        </div>
        {err && <p className="mt-3 text-sm text-danger" role="alert">{err}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={save} disabled={busy}>{busy && <Loader2 className="animate-spin" />}{edit ? 'Save' : 'Add to My Stocks'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

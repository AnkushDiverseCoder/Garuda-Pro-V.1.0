import { useEffect, useMemo, useState } from 'react'
import { Calculator, Plus, Radar, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input, Label, Switch, Textarea } from '@/components/ui'
import { journalCharges } from '@/hooks/useJournal'
import { inr, plTone } from '@/lib/journal'

const nowLocal = () => {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  return d.toISOString().slice(0, 16)
}
const blankLeg = (inst = 'CE') => ({ side: 'BUY', instrument: inst, symbol: '', strike: '', expiry: '', qty: '', entry: '', exit: '' })
const EMPTY = { underlying: '', segment: 'F&O', style: 'Intraday', strategy: '', entry_at: '', exit_at: '', stop_loss: '', target: '',
  risk_inr: '', charges: '', charges_auto: true, emotion: '', mistakes: [], notes: '', legs: [blankLeg()], scan_id: null, scan_followed: null, source: 'Manual', setup: '' }

const Chip = ({ on, tone = 'ink', children, ...p }) => (
  <button type="button" {...p} className={cn('rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
    on ? (tone === 'danger' ? 'border-danger bg-danger text-white' : 'border-ink bg-ink text-ink-foreground') : 'border-border bg-card hover:bg-muted')}>{children}</button>
)
const Seg = ({ value, options, onChange, tones }) => (
  <div className="inline-flex flex-wrap rounded-2xl bg-muted p-0.5">
    {options.map((o) => (
      <button key={o} type="button" onClick={() => onChange(o)}
        className={cn('rounded-full px-3 py-1 text-xs font-bold transition-colors', value === o ? (tones?.[o] || 'bg-card shadow-soft') : 'text-muted-foreground')}>{o}</button>
    ))}
  </div>
)
const Field = ({ label, hint, children, className }) => (
  <div className={cn('space-y-1', className)}>
    <Label className="block text-xs">{label}</Label>
    {children}
    {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
  </div>
)

/* Add / edit one trade (any number of legs). `initial` = a trade or a
   pre-fill (e.g. from a scan); `meta` = /api/journal lists + settings.
   onSave(trade) resolves to '' or an error message. */
export function TradeForm({ open, onOpenChange, initial, meta, scan, onSave, title, today }) {
  const [f, setF] = useState(EMPTY)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [chg, setChg] = useState(null)
  useEffect(() => {
    if (!open) return
    const i = initial || {}
    setF({
      ...EMPTY, ...i,
      entry_at: (i.entry_at || nowLocal()).slice(0, 16), exit_at: (i.exit_at || '').slice(0, 16),
      legs: (i.legs?.length ? i.legs : [blankLeg()]).map((l) => ({ ...blankLeg(), ...l, strike: l.strike ?? '', expiry: l.expiry ?? '', exit: l.exit ?? '' })),
      mistakes: i.mistakes || [], charges_auto: i.charges_auto !== false,
      stop_loss: i.stop_loss ?? '', target: i.target ?? '', risk_inr: i.risk_inr ?? '', charges: i.charges ?? '',
    })
    setErr('')
  }, [open, initial])
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const setLeg = (i, k, v) => setF((x) => ({ ...x, legs: x.legs.map((l, j) => (j === i ? { ...l, [k]: v } : l)) }))

  /* live Zerodha charges */
  useEffect(() => {
    if (!open) return
    const legs = f.legs.filter((l) => l.qty && l.entry)
    if (!legs.length) { setChg(null); return }
    const id = setTimeout(async () => { const r = await journalCharges(legs, f.style, f.underlying); if (r && !r._error && !r._offline) setChg(r) }, 350)
    return () => clearTimeout(id)
  }, [open, f.legs, f.style, f.underlying])

  const preview = useMemo(() => {
    const legs = f.legs.filter((l) => l.qty && l.entry !== '')
    const closed = legs.length && legs.every((l) => l.exit !== '' && l.exit != null)
    const gross = closed ? legs.reduce((a, l) => a + (Number(l.exit) - Number(l.entry)) * Number(l.qty) * (l.side === 'BUY' ? 1 : -1), 0) : null
    const charges = f.charges_auto ? chg?.total || 0 : Number(f.charges) || 0
    /* one leg + a stop loss: risk is always (entry − SL) × qty (as the server saves it) */
    const fromSl = f.stop_loss !== '' && legs.length === 1 && f.legs.length === 1
    let risk = fromSl ? Math.abs(Number(legs[0].entry) - Number(f.stop_loss)) * Number(legs[0].qty)
      : f.risk_inr !== '' ? Number(f.risk_inr) : null
    const net = gross == null ? null : gross - charges
    const s = meta?.settings || {}
    const limit = s.capital ? (s.capital * (s.risk_pct || 2)) / 100 : null
    /* the plan's reward : risk — (target − entry) ÷ (entry − SL), one leg */
    let planned = null
    if (legs.length === 1 && f.legs.length === 1 && f.stop_loss !== '' && f.target !== '') {
      const e = Number(legs[0].entry), sg = legs[0].side === 'BUY' ? 1 : -1
      const rk = (e - Number(f.stop_loss)) * sg, rw = (Number(f.target) - e) * sg
      if (rk > 0 && rw > 0) planned = rw / rk
    }
    return { gross, net, charges, risk, fromSl, planned, r: net != null && risk ? net / risk : null, limit, over: limit && risk && risk > limit }
  }, [f, chg, meta])

  const submit = async () => {
    setBusy(true); setErr('')
    const body = { ...f, legs: f.legs.filter((l) => l.symbol || l.qty || l.entry), exit_at: f.exit_at || null }
    const e = await onSave?.(body)
    setBusy(false)
    if (e) setErr(e); else onOpenChange?.(false)
  }
  const toggleMistake = (m) => set('mistakes', f.mistakes.includes(m) ? f.mistakes.filter((x) => x !== m) : [...f.mistakes, m])
  const inst = meta?.instruments || ['EQ', 'FUT', 'CE', 'PE']

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-[min(76rem,calc(100%-2rem))] overflow-y-auto p-0">
        <div className="sticky top-0 z-10 border-b border-border bg-card px-6 pb-3 pt-5">
          <DialogHeader className="mb-0">
            <DialogTitle>{title || (initial?.id ? `Edit trade #${initial.id}` : 'Add a trade')}</DialogTitle>
            <DialogDescription>One trade can have many legs — a straddle or iron fly is one trade. Charges are worked out for you.</DialogDescription>
          </DialogHeader>
        </div>
        <div className="space-y-5 px-6 py-5">
          {scan && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-primary-soft px-4 py-3 text-sm">
              <Radar className="size-4" />
              <span className="min-w-0 flex-1 basis-56">From scan: <b>{scan.title}</b> · {scan.when} · said <b>{scan.decision}</b></span>
              <Seg value={f.scan_followed === 'changed' ? 'Changed it' : 'Followed it'} options={['Followed it', 'Changed it']}
                onChange={(v) => set('scan_followed', v === 'Changed it' ? 'changed' : 'followed')} />
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Underlying"><Input value={f.underlying} onChange={(e) => set('underlying', e.target.value.toUpperCase())} placeholder="NIFTY, RELIANCE…" list="j-under" /></Field>
            <datalist id="j-under">{(meta?.underlyings || []).map((u) => <option key={u} value={u} />)}</datalist>
            <Field label="Segment"><Seg value={f.segment} options={meta?.segments || ['F&O', 'Equity']} onChange={(v) => { set('segment', v); if (v === 'Equity') setF((x) => ({ ...x, segment: v, legs: x.legs.map((l) => ({ ...l, instrument: 'EQ' })) })) }} /></Field>
            <Field label="Style"><Seg value={f.style} options={meta?.styles || ['Intraday', 'Swing', 'Positional', 'Delivery']} onChange={(v) => set('style', v)} /></Field>
            <Field label="Strategy"><Input value={f.strategy} onChange={(e) => set('strategy', e.target.value)} placeholder="Call buy, Iron fly, Breakout…" list="j-strat" /></Field>
            <datalist id="j-strat">{(meta?.strategies || []).map((u) => <option key={u} value={u} />)}</datalist>
          </div>
          {!f.scan_id && (
            <div className="flex flex-wrap items-end gap-3 rounded-2xl bg-muted/60 px-4 py-3">
              <p className="min-w-0 flex-1 basis-56 text-sm"><b>My own trade</b> — not from a scan, so it is kept apart from the scan results.</p>
              <Field label="Why I took it" className="w-full sm:w-64">
                <Input value={f.setup || ''} onChange={(e) => set('setup', e.target.value)} placeholder="Breakout, support bounce, news…" list="j-setup" />
              </Field>
              <datalist id="j-setup">{(meta?.setups || []).map((u) => <option key={u} value={u} />)}</datalist>
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">Legs</p>
              <Button size="sm" variant="outline" onClick={() => set('legs', [...f.legs, blankLeg(f.segment === 'Equity' ? 'EQ' : 'CE')])}><Plus />Add leg</Button>
            </div>
            <div className="space-y-2">
              {f.legs.map((l, i) => (
                <div key={i} className={cn('grid items-end gap-2 rounded-2xl border p-3 sm:grid-cols-6 lg:grid-cols-[auto_auto_1.6fr_.8fr_1fr_.8fr_.9fr_.9fr_auto]', l.side === 'SELL' ? 'border-danger/30 bg-danger-soft/40' : 'border-success/30 bg-success-soft/40')}>
                  <Field label="Side"><Seg value={l.side} options={['BUY', 'SELL']} onChange={(v) => setLeg(i, 'side', v)} tones={{ BUY: 'bg-success text-white', SELL: 'bg-danger text-white' }} /></Field>
                  <Field label="Type"><Seg value={l.instrument} options={f.segment === 'Equity' ? ['EQ'] : inst} onChange={(v) => setLeg(i, 'instrument', v)} /></Field>
                  <Field label="Symbol / contract" className="sm:col-span-2 lg:col-span-1"><Input value={l.symbol} onChange={(e) => setLeg(i, 'symbol', e.target.value.toUpperCase())} placeholder={l.instrument === 'EQ' ? 'RELIANCE' : 'NIFTY 26000 CE'} /></Field>
                  <Field label="Strike"><Input inputMode="decimal" value={l.strike} onChange={(e) => setLeg(i, 'strike', e.target.value)} disabled={!['CE', 'PE'].includes(l.instrument)} /></Field>
                  <Field label="Expiry"><Input type="date" value={l.expiry || ''} onChange={(e) => setLeg(i, 'expiry', e.target.value)} disabled={l.instrument === 'EQ'} /></Field>
                  <Field label="Qty"><Input inputMode="decimal" value={l.qty} onChange={(e) => setLeg(i, 'qty', e.target.value)} /></Field>
                  <Field label="Entry ₹"><Input inputMode="decimal" value={l.entry} onChange={(e) => setLeg(i, 'entry', e.target.value)} /></Field>
                  <Field label="Exit ₹"><Input inputMode="decimal" value={l.exit} onChange={(e) => setLeg(i, 'exit', e.target.value)} placeholder="open" /></Field>
                  <Button size="icon" variant="ghost" className="size-9 text-danger" disabled={f.legs.length === 1} onClick={() => set('legs', f.legs.filter((_, j) => j !== i))} title="Remove leg"><Trash2 /></Button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Entry time"><Input type="datetime-local" value={f.entry_at} onChange={(e) => set('entry_at', e.target.value)} /></Field>
            <Field label="Exit time" hint="Leave empty while open"><Input type="datetime-local" value={f.exit_at} onChange={(e) => set('exit_at', e.target.value)} /></Field>
            <Field label="Stop loss" hint={f.legs.length > 1 ? 'Net premium for the whole position' : 'Price'}><Input inputMode="decimal" value={f.stop_loss} onChange={(e) => set('stop_loss', e.target.value)} /></Field>
            <Field label="Target" hint={preview.planned ? `Plan: risk 1 : reward ${preview.planned.toFixed(1)} (${preview.planned.toFixed(1)}R)` : f.legs.length === 1 ? 'With a stop loss, shows your planned R' : ''}><Input inputMode="decimal" value={f.target} onChange={(e) => set('target', e.target.value)} /></Field>
            <Field label="Risk ₹" hint={preview.fromSl ? '(Entry − stop loss) × qty' : f.legs.length > 1 ? 'Max loss of the position' : 'Or fill the stop loss'}>
              {preview.fromSl
                ? <Input readOnly tabIndex={-1} className="bg-muted tabular-nums" value={preview.risk ? String(Math.round(preview.risk)) : ''} />
                : <Input inputMode="decimal" value={f.risk_inr} onChange={(e) => set('risk_inr', e.target.value)} />}
            </Field>
          </div>
          {!initial?.id && today?.stop && f.entry_at.slice(0, 10) === today.day && (
            <Alert tone="danger" title="Your daily rule says stop for today.">Reached: {today.reached.join(' · ')}. You can still save it — it will be counted as a trade taken after your limit.</Alert>
          )}
          {preview.over && <Alert tone="danger" title={`This trade risks ${inr(preview.risk)} — more than your ${meta.settings.risk_pct}% limit (${inr(preview.limit)}).`} />}

          <div className="grid gap-4 lg:grid-cols-2">
            <Field label="How did you feel at entry?">
              <div className="flex flex-wrap gap-1.5">{(meta?.emotions || []).map((m) => <Chip key={m} on={f.emotion === m} onClick={() => set('emotion', f.emotion === m ? '' : m)}>{m}</Chip>)}</div>
            </Field>
            <Field label="Any mistakes? (be honest — this is where the money is)">
              <div className="flex flex-wrap gap-1.5">{(meta?.mistakes || []).map((m) => <Chip key={m} tone="danger" on={f.mistakes.includes(m)} onClick={() => toggleMistake(m)}>{m}</Chip>)}</div>
            </Field>
          </div>
          <Field label="Notes — why you took it, what you learnt"><Textarea rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></Field>
        </div>

        <div className="sticky bottom-0 border-t border-border bg-card px-6 py-4">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <div className="flex items-center gap-2">
              <Calculator className="size-4 text-muted-foreground" />
              <span className="text-muted-foreground">Charges</span>
              {f.charges_auto
                ? <b className="tabular-nums" title={chg ? `Brokerage ${chg.brokerage} · STT ${chg.stt} · Exchange ${chg.exchange} · GST ${chg.gst} · Stamp ${chg.stamp} · SEBI ${chg.sebi}` : ''}>{inr(chg?.total || 0, { dp: 2 })}</b>
                : <Input className="h-8 w-24" inputMode="decimal" value={f.charges} onChange={(e) => set('charges', e.target.value)} />}
              <Switch checked={f.charges_auto} onCheckedChange={(v) => set('charges_auto', v)} aria-label="Work out charges" />
              <span className="text-[11px] text-muted-foreground">{f.charges_auto ? 'auto (Zerodha)' : 'typed'}</span>
            </div>
            <span>Net P&L <b className={cn('tabular-nums', plTone(preview.net))}>{preview.net != null ? inr(preview.net, { sign: true }) : 'open'}</b></span>
            {preview.r != null && <span>Result <b className={cn('tabular-nums', plTone(preview.r))}>{preview.r > 0 ? '+' : ''}{preview.r.toFixed(2)}R</b></span>}
            <div className="flex flex-1 basis-full flex-wrap items-center justify-end gap-2 sm:basis-auto">
              {err && <span className="self-center text-xs font-semibold text-danger">{err}</span>}
              <Button variant="outline" onClick={() => onOpenChange?.(false)}>Cancel</Button>
              <Button variant="ink" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Save trade'}</Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

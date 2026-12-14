import { useState } from 'react'
import { BatteryLow, BatteryMedium, IndianRupee, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { agoLabel } from '@/lib/time'
import { Alert, Badge, Button, Card, Input, Label, Progress, Skeleton } from '@/components/ui'
import { useAuth } from '@/auth/AuthContext.jsx'
import { useAiWallet } from '@/hooks/useAi'

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`

/* AI balance, like a prepaid wallet.
   Admin: the company balance (record each recharge, warning level) and every
   member's own wallet (give a company-key member a limit).
   Member: ONLY their own wallet — never the company's (owner, 14 Dec 2026). */
export function AiBalanceCard({ className }) {
  const { user } = useAuth()
  const admin = user?.role === 'admin'
  const wallet = useAiWallet()
  const { data: w, state, recharge, setLowAlert } = wallet
  const [amt, setAmt] = useState('')
  const [low, setLow] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  if (state === 'loading' || !w) return <Skeleton className={cn('h-72 w-full rounded-3xl', className)} />
  if (w.personal) return <MyWallet w={w} wallet={wallet} className={className} />
  const frac = w.credit_inr > 0 ? Math.max(0, Math.min(100, (w.balance_inr / w.credit_inr) * 100)) : 0

  const onRecharge = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    const r = await recharge(amt)
    setBusy(false)
    setMsg(r.ok ? { tone: 'success', text: `Recharge of ${inr(amt)} recorded.` } : { tone: 'danger', text: r.error })
    if (r.ok) setAmt('')
  }
  const onLow = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    const r = await setLowAlert(low)
    setBusy(false)
    setMsg(r.ok ? { tone: 'success', text: `Warning level set to ${inr(low)}.` } : { tone: 'danger', text: r.error })
    if (r.ok) setLow('')
  }

  return (
    <Card tone="dark" className={cn('relative isolate space-y-5 overflow-clip p-6', className)}>
      <div aria-hidden className="absolute -right-12 -top-12 -z-10 size-52 animate-glow rounded-full bg-hero-glow/20 blur-3xl" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Company AI balance</h3>
          <p className="mt-0.5 text-xs text-white/50">Only you see this · members see their own wallet</p>
        </div>
        <Badge variant={w.is_low ? 'coral' : 'yellow'}>{w.is_low ? <BatteryLow /> : <BatteryMedium />}{w.is_low ? 'Low — recharge' : 'OK'}</Badge>
      </div>
      <div>
        <p className="text-4xl font-semibold tracking-tight">{inr(w.balance_inr)} <span className="text-base font-medium text-white/50">left</span></p>
        <Progress className="mt-3" showScale={false} value={frac} tone={w.is_low ? 'coral' : 'yellow'} />
        <p className="mt-2 text-xs text-white/50">
          {inr(w.spent_inr)} used of {inr(w.credit_inr)} recharged · {w.month_scans} AI scans in {w.month_label} ({inr(w.month_spent_inr)})
        </p>
        <p className="mt-1 text-xs text-white/50">A yellow warning shows on every page for the Admin below {inr(w.low_alert_inr)}.</p>
      </div>

      {admin && (
        <div className="space-y-3 rounded-2xl bg-hero-muted p-4">
          <form onSubmit={onRecharge} className="space-y-2">
            <Label htmlFor="rc" className="text-white">Recharged on Anthropic? Record it here</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <IndianRupee className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="rc" type="number" min="1" step="1" inputMode="numeric" className="pl-10 text-foreground" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="2000" required />
              </div>
              <Button type="submit" disabled={busy}><Plus />Add</Button>
            </div>
          </form>
          <form onSubmit={onLow} className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 space-y-2">
              <Label htmlFor="la" className="text-white">Warn me below (₹)</Label>
              <Input id="la" type="number" min="0" step="50" inputMode="numeric" className="text-foreground" value={low} onChange={(e) => setLow(e.target.value)} placeholder={String(w.low_alert_inr)} required />
            </div>
            <Button type="submit" variant="secondary" disabled={busy}>Set</Button>
          </form>
          {w.history?.length > 0 && (
            <div className="pt-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/40">Recent recharges</p>
              <ul className="mt-1 space-y-1 text-xs text-white/70">
                {w.history.slice(0, 4).map((h) => <li key={h.ts} className="flex justify-between"><span>{agoLabel(h.ts)} · {h.by}</span><b className="text-white">{inr(h.amount_inr)}</b></li>)}
              </ul>
            </div>
          )}
        </div>
      )}
      {admin && w.members?.length > 0 && <Members members={w.members} allot={wallet.allot} />}
      {msg && <Alert tone={msg.tone} title={msg.text} />}
      {!w.has_company_key && <p className="text-xs text-white/50">The company Claude key is not on the server yet, so no warning will show until it is.</p>}
    </Card>
  )
}

/* Admin: every member's own wallet; a company-key member can be given a limit. */
function Members({ members, allot }) {
  const [open, setOpen] = useState('')
  const [amt, setAmt] = useState('')
  const [msg, setMsg] = useState(null)
  const give = async (e, m) => {
    e.preventDefault(); setMsg(null)
    const r = await allot(m.id, amt)
    setMsg(r.ok ? { tone: 'success', text: `${inr(amt)} added to ${m.name}.` } : { tone: 'danger', text: r.error })
    if (r.ok) { setAmt(''); setOpen('') }
  }
  return (
    <div className="space-y-2 rounded-2xl bg-hero-muted p-4">
      <p className="text-[11px] font-bold uppercase tracking-wider text-white/40">Members&apos; own wallets</p>
      <ul className="divide-y divide-white/10 text-xs">
        {members.map((m) => (
          <li key={m.id} className="py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold text-white">{m.name}</p>
                <p className="text-white/50">
                  {m.mode === 'own' ? 'Own Claude key' : 'Company key'} ·{' '}
                  {m.has_wallet ? <>{inr(m.balance_inr)} left of {inr(m.credit_inr)}</> : m.mode === 'own' ? 'no recharge recorded' : 'no limit — uses company balance'}
                  {' '}· {m.month_scans} scans in {m.month_label}
                </p>
              </div>
              {m.mode !== 'own' && <Button size="sm" variant="secondary" onClick={() => { setOpen(open === m.id ? '' : m.id); setAmt('') }}><Plus />Give limit</Button>}
            </div>
            {open === m.id && (
              <form onSubmit={(e) => give(e, m)} className="mt-2 flex gap-2">
                <Input type="number" min="1" step="1" inputMode="numeric" className="text-foreground" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="500" required />
                <Button type="submit">Add ₹</Button>
              </form>
            )}
          </li>
        ))}
      </ul>
      {msg && <Alert tone={msg.tone} title={msg.text} />}
    </div>
  )
}

/* Member: their own wallet only. */
function MyWallet({ w, wallet, className }) {
  const own = w.mode === 'own'
  const [amt, setAmt] = useState('')
  const [low, setLow] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const frac = w.credit_inr > 0 ? Math.max(0, Math.min(100, (w.balance_inr / w.credit_inr) * 100)) : 0
  const run = async (e, fn, ok) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    const r = await fn()
    setBusy(false)
    setMsg(r.ok ? { tone: 'success', text: ok } : { tone: 'danger', text: r.error })
    if (r.ok) { setAmt(''); setLow('') }
  }
  return (
    <Card tone="dark" className={cn('relative isolate space-y-5 overflow-clip p-6', className)}>
      <div aria-hidden className="absolute -right-12 -top-12 -z-10 size-52 animate-glow rounded-full bg-hero-glow/20 blur-3xl" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">My AI balance</h3>
          <p className="mt-0.5 text-xs text-white/50">{own ? 'Your own Claude key — record each recharge you do on Anthropic' : 'Company Claude key — your limit is given by the Admin'}</p>
        </div>
        {w.has_wallet && <Badge variant={w.is_low ? 'coral' : 'yellow'}>{w.is_low ? <BatteryLow /> : <BatteryMedium />}{w.is_low ? 'Low' : 'OK'}</Badge>}
      </div>
      {w.has_wallet ? (
        <div>
          <p className="text-4xl font-semibold tracking-tight">{inr(w.balance_inr)} <span className="text-base font-medium text-white/50">left</span></p>
          <Progress className="mt-3" showScale={false} value={frac} tone={w.is_low ? 'coral' : 'yellow'} />
          <p className="mt-2 text-xs text-white/50">{inr(w.spent_inr)} used of {inr(w.credit_inr)} {own ? 'recharged' : 'limit'} · {w.month_scans} AI scans in {w.month_label} ({inr(w.month_spent_inr)})</p>
        </div>
      ) : (
        <p className="text-sm text-white/70">
          {own ? 'No recharge recorded yet. Add the amount you put on your Anthropic account and the app will count your scans down from it.'
            : <>No personal limit yet — your scans use the company balance. {w.month_scans} AI scans in {w.month_label} ({inr(w.month_spent_inr)}).</>}
        </p>
      )}
      {own && (
        <div className="space-y-3 rounded-2xl bg-hero-muted p-4">
          <form onSubmit={(e) => run(e, () => wallet.myRecharge(amt), `Recharge of ${inr(amt)} recorded.`)} className="space-y-2">
            <Label htmlFor="myrc" className="text-white">Recharged on Anthropic? Record it here</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <IndianRupee className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="myrc" type="number" min="1" step="1" inputMode="numeric" className="pl-10 text-foreground" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="1000" required />
              </div>
              <Button type="submit" disabled={busy}><Plus />Add</Button>
            </div>
          </form>
          <form onSubmit={(e) => run(e, () => wallet.myLowAlert(low), `Warning level set to ${inr(low)}.`)} className="flex flex-wrap items-end gap-2">
            <div className="min-w-0 flex-1 space-y-2">
              <Label htmlFor="mylow" className="text-white">Warn me below (₹)</Label>
              <Input id="mylow" type="number" min="0" step="50" inputMode="numeric" className="text-foreground" value={low} onChange={(e) => setLow(e.target.value)} placeholder={String(w.low_alert_inr)} required />
            </div>
            <Button type="submit" variant="secondary" disabled={busy}>Set</Button>
          </form>
        </div>
      )}
      {w.history?.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-white/40">{own ? 'My recharges' : 'Limits given'}</p>
          <ul className="mt-1 space-y-1 text-xs text-white/70">
            {w.history.slice(0, 5).map((h) => <li key={h.ts} className="flex justify-between"><span>{agoLabel(h.ts)}{h.note ? ` · ${h.note}` : ''}</span><b className="text-white">{inr(h.amount_inr)}</b></li>)}
          </ul>
        </div>
      )}
      {msg && <Alert tone={msg.tone} title={msg.text} />}
    </Card>
  )
}

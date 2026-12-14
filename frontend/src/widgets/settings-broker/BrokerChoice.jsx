import { useState } from 'react'
import { Landmark } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Card } from '@/components/ui'
import { useBroker, useBrokerActions } from '@/hooks/useBroker'

/* Which broker is MY demat account with? (owner, 14 Dec 2026)
   Members only — the Admin stays on Zerodha (his login gives the team its
   live prices). Choosing Dhan never changes live prices or scans. */
export function BrokerChoice({ className }) {
  const b = useBroker()
  const act = useBrokerActions()
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState(null)
  if (!b.canChoose) return null

  const pick = async (v) => {
    if (v === b.broker || busy) return
    setBusy(v); setMsg(null)
    const r = await act.choose(v)
    setBusy('')
    setMsg(r.ok ? { tone: 'success', text: r.text } : { tone: 'danger', text: r.error })
  }

  const opts = [
    { v: 'zerodha', title: 'Zerodha', text: 'Connect your Zerodha (Kite) login each day.' },
    { v: 'dhan', title: 'Dhan', text: 'Your holdings, funds and trades come from your own Dhan account.' },
  ]
  return (
    <Card className={cn('space-y-4 p-6', className)}>
      <div>
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Landmark className="size-5" />My demat account is with</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Live prices, scans and the option chain work the same for everyone. This choice only decides where <b>your own</b> holdings, funds and trades are read from.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {opts.map((o) => (
          <button key={o.v} type="button" onClick={() => pick(o.v)} aria-pressed={b.broker === o.v} disabled={!!busy}
            className={cn('flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors disabled:opacity-60',
              b.broker === o.v ? 'border-foreground bg-primary-soft' : 'border-transparent bg-muted hover:border-border')}>
            <span className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2', b.broker === o.v ? 'border-foreground' : 'border-muted-foreground/40')}>
              {b.broker === o.v && <span className="size-2.5 rounded-full bg-foreground" />}
            </span>
            <span><span className="block text-sm font-semibold">{busy === o.v ? 'Saving…' : o.title}</span><span className="block text-xs text-muted-foreground">{o.text}</span></span>
          </button>
        ))}
      </div>
      {msg && <Alert tone={msg.tone} title={msg.text} />}
    </Card>
  )
}

import { useState } from 'react'
import { BellOff, BellRing, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Button, Card, Input, Select, Skeleton } from '@/components/ui'
import { TvLink } from '@/components/common'
import { useWatchlist } from '@/hooks/usePro'

/* My Watchlist (owner, 14 Dec 2026): stocks I am waiting for, each with one
   simple alert ("tell me at ₹420", "near the 200-day average"…). Checked
   every 5 minutes in market hours; the alert comes to the bell and the phone. */
const rs = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`)
const NEEDS = { below: '₹ price', above: '₹ price', fall: '% fall' }
const EMPTY = { symbol: '', rule: 'below', value: '', note: '' }

function ruleText(r, rules) {
  const label = rules.find((x) => x.id === r.rule)?.label || ''
  if (r.rule === 'below' || r.rule === 'above') return `${label} ${rs(r.value)}`
  if (r.rule === 'fall') return `Falls ${r.value}% or more in a day`
  return label
}

export function Watchlist({ initialSymbol = '', className }) {
  const w = useWatchlist()
  const [f, setF] = useState({ ...EMPTY, symbol: initialSymbol.toUpperCase() })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const add = async (e) => {
    e.preventDefault()
    setBusy(true); setMsg(null)
    const r = await w.save(f)
    setBusy(false)
    if (r.ok) { setMsg({ tone: 'success', text: `${f.symbol.toUpperCase()} added.` }); setF(EMPTY) } else setMsg({ tone: 'danger', text: r.error })
  }
  const act = async (fn) => { const r = await fn(); if (!r.ok) setMsg({ tone: 'danger', text: r.error }) }

  return (
    <div className={cn('space-y-4 lg:space-y-5', className)}>
      <Card className="p-5">
        <form onSubmit={add} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,0.8fr)_minmax(0,1.4fr)_auto] lg:items-end">
          <label className="space-y-1 text-sm"><span className="font-medium">Stock (NSE symbol)</span>
            <Input value={f.symbol} onChange={(e) => setF({ ...f, symbol: e.target.value.toUpperCase() })} placeholder="e.g. ITC" required /></label>
          <label className="space-y-1 text-sm"><span className="font-medium">Alert me when</span>
            <Select value={f.rule} onChange={(e) => setF({ ...f, rule: e.target.value })}>
              {w.rules.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
            </Select></label>
          <label className="space-y-1 text-sm"><span className="font-medium">{NEEDS[f.rule] || 'Value'}</span>
            <Input autoFocus={!!initialSymbol} type="number" step="any" min="0" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} disabled={!NEEDS[f.rule]} required={!!NEEDS[f.rule]} placeholder={NEEDS[f.rule] ? '' : 'not needed'} /></label>
          <label className="space-y-1 text-sm"><span className="font-medium">My note <span className="font-normal text-muted-foreground">(optional)</span></span>
            <Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="why I am watching it" maxLength={120} /></label>
          <Button type="submit" disabled={busy}><Plus />{busy ? 'Adding…' : 'Add'}</Button>
        </form>
      </Card>
      {msg && <Alert tone={msg.tone} title={msg.text} />}
      {(w.state === 'error' || w.state === 'offline') && <Alert tone="danger" title={w.error} />}
      {w.state === 'loading' && !w.data && <Skeleton className="h-40 rounded-3xl" />}

      {w.data && (w.rows.length === 0
        ? <p className="rounded-2xl bg-muted/50 px-4 py-10 text-center text-sm text-muted-foreground">Your watchlist is empty. Add a stock above — Garuda will tell you when it reaches your price.</p>
        : <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted-foreground">
                  <tr><th className="px-5 py-3 font-semibold">Stock</th><th className="px-2 py-3 text-right font-semibold">Price now</th><th className="px-2 py-3 text-right font-semibold">Today</th><th className="px-2 py-3 font-semibold">My alert</th><th className="px-2 py-3 text-right font-semibold">Distance</th><th className="px-2 py-3 font-semibold">Status</th><th className="px-5 py-3" /></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {w.rows.map((r) => (
                    <tr key={r.id}>
                      <td className="px-5 py-3"><span className="flex items-center gap-1.5 font-semibold">{r.symbol}<TvLink name={r.symbol} /></span>{r.note && <span className="block text-xs text-muted-foreground">{r.note}</span>}</td>
                      <td className="px-2 py-3 text-right font-semibold tabular-nums">{rs(r.ltp)}</td>
                      <td className={cn('px-2 py-3 text-right tabular-nums', r.change_pct > 0 ? 'text-success' : r.change_pct < 0 ? 'text-danger' : '')}>{r.change_pct == null ? '—' : `${r.change_pct > 0 ? '+' : ''}${r.change_pct}%`}</td>
                      <td className="px-2 py-3">{ruleText(r, w.rules)}{r.level && r.rule !== 'below' && r.rule !== 'above' ? <span className="block text-xs text-muted-foreground">level {rs(r.level)}</span> : null}</td>
                      <td className="px-2 py-3 text-right tabular-nums">{r.away_pct == null ? '—' : `${Math.abs(r.away_pct)}% ${r.away_pct > 0 ? 'above' : 'below'}`}</td>
                      <td className="px-2 py-3">
                        {r.rule === 'none' ? <span className="text-xs text-muted-foreground">Just watching</span>
                          : r.armed ? <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold"><BellRing className="size-3" />Waiting</span>
                            : <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success"><BellOff className="size-3" />Alert sent</span>}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        {!r.armed && r.rule !== 'none' && <Button variant="ghost" size="icon-sm" aria-label={`Alert me again for ${r.symbol}`} onClick={() => act(() => w.rearm(r.id))}><RotateCcw /></Button>}
                        <Button variant="ghost" size="icon-sm" aria-label={`Remove ${r.symbol}`} onClick={() => act(() => w.remove(r.id))}><Trash2 /></Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>)}
      {w.data && !w.live && w.rows.length > 0 && <p className="text-xs text-muted-foreground">Prices appear when the team's Zerodha is connected today.</p>}
    </div>
  )
}

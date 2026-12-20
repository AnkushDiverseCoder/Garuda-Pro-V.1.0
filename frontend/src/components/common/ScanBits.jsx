import { useState } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'
import { RISK_PCT, useCapital } from '@/hooks/useEntryScan'
import { fmtIn } from './FlowBits'

/* Pieces shared by every Part 2 scan screen (Trend Pullback, Early Reversal, Family Agrees):
   the stock-list choice and the trading-capital box. Same look and same saved choice everywhere. */

/* b = useScanBase() — Strong NIFTY 500 · Strong IPOs · ★ My stars (+ All / NIFTY 500 / IPOs inside stars) */
export function ScanScopeBar({ b, onChange, className }) {
  const pick = (fn) => (v) => { fn(v); onChange?.() }
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <span className="text-sm font-semibold">Scan</span>
      <div role="tablist" aria-label="Which stocks" className="flex rounded-full bg-muted p-0.5">
        {[['n500', `Strong NIFTY 500 (${b.n500Rows.length})`], ['ipo', `Strong IPOs (${b.ipoRows.length})`], ['stars', `★ My stars (${b.stars.length})`]].map(([k, label]) => (
          <button key={k} role="tab" aria-selected={b.scope === k} type="button" onClick={() => pick(b.setScope)(k)}
            className={cn('rounded-full px-3.5 py-1 text-sm font-semibold', b.scope === k ? 'bg-card shadow-sm' : 'text-muted-foreground')}>{label}</button>
        ))}
      </div>
      <span className="text-xs text-muted-foreground">
        {b.scope === 'stars' ? 'Only the stocks you starred in Part 1 (any grade, NIFTY 500 or IPO) — scanned with your Zerodha, seen only by you.'
          : b.scope === 'ipo' ? `Strong IPOs listed in the period chosen in Part 1: ${b.ipoLabel}. Change it in Part 1 → IPOs.`
          : 'Every Strong company of the NIFTY 500 — one scan shared by the team.'}
      </span>
      {b.scope === 'stars' && !!b.mineScan.rows.length && (
        <div role="tablist" aria-label="Stars from" className="flex basis-full flex-wrap gap-2 sm:basis-auto">
          {[['all', 'All'], ['n500', 'NIFTY 500'], ['ipo', 'IPOs']].map(([k, label]) => (
            <button key={k} role="tab" aria-selected={b.from === k} type="button" onClick={() => pick(b.setFrom)(k)}
              className={cn('rounded-full border px-3 py-1 text-xs font-semibold', b.from === k ? 'border-info bg-info-soft text-info' : 'border-border bg-card text-muted-foreground hover:bg-muted/60')}>
              {label} <span className="tabular-nums opacity-70">{b.starFrom[k]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* the person's trading capital, typed once — turns every plan into a number of shares */
export function CapitalBox({ className }) {
  const [cap, setCap] = useCapital()
  const [v, setV] = useState(cap ? String(cap) : '')
  return (
    <label className={cn('flex basis-full flex-wrap items-center gap-2 text-sm', className)}>
      <b>My trading capital ₹</b>
      <input value={v} type="number" min="0" step="10000" placeholder="e.g. 1500000" aria-label="My trading capital"
        onChange={(ev) => setV(ev.target.value)} onBlur={() => setCap(v)} onKeyDown={(ev) => ev.key === 'Enter' && setCap(v)}
        className="h-9 w-40 rounded-xl border border-input bg-card px-3 text-sm font-semibold tabular-nums shadow-soft" />
      <span className="text-muted-foreground">
        {cap ? `Each plan risks ${RISK_PCT}% = ₹${fmtIn(cap * RISK_PCT / 100, 0)} — the shares are worked out for you. Saved on this device only.`
          : `Type it once — each plan will then show how many shares to buy so a stop loses only ${RISK_PCT}%.`}
      </span>
    </label>
  )
}

/* last scan line + "Scan now" (scan = useEntryScan / useScanBase().scan); text = what to show when not scanning */
export function ScanNowBar({ scan, text, className }) {
  return (
    <>
      <div className={cn('mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-sm', className)}>
        <span className="mr-auto">{scan.building ? `Scanning ${scan.done} of ${scan.total || '…'}…` : text}</span>
        <Button variant="outline" size="sm" onClick={scan.scan} disabled={scan.building}>
          {scan.building ? <Loader2 className="animate-spin" /> : <RefreshCw />}Scan now
        </Button>
      </div>
      {(scan.note || scan.error) && <p className="mt-2 text-sm text-warning">{scan.note || scan.error}</p>}
    </>
  )
}

/* status filter chips: items = [[key, label]], counts = { key: n } */
export function FilterChips({ items, value, onChange, counts = {}, label = 'Status', className }) {
  return (
    <div className={cn('mt-3 flex flex-wrap gap-2', className)} role="tablist" aria-label={label}>
      {items.map(([k, text]) => (
        <button key={k} role="tab" aria-selected={value === k} type="button" onClick={() => onChange(k)}
          className={cn('rounded-full border px-3 py-1 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === k ? 'border-foreground bg-foreground text-background' : 'border-border bg-card hover:bg-muted/60')}>
          {text} <span className="tabular-nums opacity-70">{counts[k] ?? 0}</span>
        </button>
      ))}
    </div>
  )
}

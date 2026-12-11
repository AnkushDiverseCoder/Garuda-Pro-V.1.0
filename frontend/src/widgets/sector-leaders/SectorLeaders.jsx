import { useState } from 'react'
import { Crown, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, Input, Label, ThinBar } from '@/components/ui'
import { TvLink, TvWatchlist } from '@/components/common'
import { useSectorLeaders, useSizing } from '@/hooks/useSectors'

const SETUP = {
  'Breakout triggered': 'bg-primary text-primary-foreground',
  'Pullback ready': 'bg-hero text-white',
  Forming: 'bg-primary-soft',
  Extended: 'bg-coral-soft text-coral',
  'Not ready': 'bg-muted text-muted-foreground',
}
const MOOD = { Accumulation: '🟢', Distribution: '🔴', Neutral: '⚪' }
const rup = (n) => `₹${Math.round(n || 0).toLocaleString('en-IN')}`

function StockCard({ s, rank }) {
  const [why, setWhy] = useState(false)
  const t = s.trade
  return (
    <div className={cn('rounded-2xl border p-4', rank <= 3 ? 'border-foreground/20 bg-muted' : 'border-border/70')}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-extrabold text-muted-foreground">#{rank}</span>
        <b>{s.symbol}</b><TvLink name={s.symbol} />
        <span className="text-xs text-muted-foreground">{rup(s.ltp)}</span>
        <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-bold', SETUP[s.setup] || SETUP['Not ready'])}>{s.setup}</span>
        {s.emotion && <span title={s.emotion.why} className="text-xs text-muted-foreground">{MOOD[s.emotion.mood]} {s.emotion.mood}</span>}
        <span className="ml-auto text-xs text-muted-foreground">strength <b className="text-base text-foreground">{s.score}</b></span>
      </div>
      <ThinBar className="my-2" value={s.score} tone={s.score >= 70 ? 'yellow' : s.score >= 50 ? 'ink' : 'coral'} />
      <p className="text-sm text-muted-foreground">{s.setup_note}</p>
      {t && (
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 rounded-xl bg-card px-3 py-2 text-sm">
          <span>Entry <b>{t.entry_from}–{t.entry_to}</b></span>
          <span>Stop <b className="text-danger">{t.stop}</b></span>
          <span>T1 <b className="text-success">{t.target1}</b> · T2 <b className="text-success">{t.target2}</b></span>
          {t.qty != null && <span className="ml-auto">Qty <b>{t.qty}</b> <span className="text-muted-foreground">(risk {rup(t.risk_amount)})</span></span>}
        </div>
      )}
      <button type="button" onClick={() => setWhy((w) => !w)} aria-expanded={why}
        className="mt-2 text-xs font-semibold underline decoration-primary decoration-2 underline-offset-4">
        {why ? 'Hide why' : 'Why this score?'}
      </button>
      {why && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
          {s.reasons.map((r, i) => <li key={i}>{r.text} <b className="text-foreground">+{r.points}</b></li>)}
        </ul>
      )}
    </div>
  )
}

/* A sector's strongest stocks, with entry, stop-loss, targets and quantity for your capital. */
export function SectorLeaders({ sectorKey, title, className }) {
  const sizing = useSizing()
  const [applied, setApplied] = useState({ capital: sizing.capital, riskPct: sizing.riskPct })
  const [all, setAll] = useState(false)
  const { stocks, state, error, counted, skipped, tradable } = useSectorLeaders(sectorKey, applied)
  const rows = all ? stocks : stocks.slice(0, 5)
  const apply = (e) => { e?.preventDefault(); setApplied({ capital: sizing.capital, riskPct: sizing.riskPct }) }

  return (
    <section className={cn('space-y-3', className)} aria-label={`Strongest stocks in ${title || sectorKey}`}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-60">
          <h3 className="flex items-center gap-2 text-lg font-semibold"><Crown className="size-5" />Which stocks in {title || sectorKey}?</h3>
          <p className="mt-1 text-xs text-muted-foreground">Every stock scored 0–100 on strength vs NIFTY, trend, momentum, volume, distance from its 52-week high and RSI — then the setup and risk are worked out. No AI cost.</p>
        </div>
        <form onSubmit={apply} className="flex items-end gap-2">
          <div className="space-y-1"><Label htmlFor="cap" className="text-xs">Capital ₹</Label>
            <Input id="cap" inputMode="numeric" className="h-9 w-28" value={sizing.capital} onChange={(e) => sizing.setCapital(e.target.value.replace(/[^\d]/g, ''))} /></div>
          <div className="space-y-1"><Label htmlFor="risk" className="text-xs">Risk %</Label>
            <Input id="risk" inputMode="decimal" className="h-9 w-16" value={sizing.riskPct} onChange={(e) => sizing.setRiskPct(e.target.value.replace(/[^\d.]/g, ''))} /></div>
          <Button type="submit" size="sm" variant="ink" className="h-9">Size</Button>
        </form>
      </div>

      {state === 'loading' && (
        <p className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />Reading every stock in {title || sectorKey} on live data… this takes a few seconds.
        </p>
      )}
      {state === 'error' && <p className="text-sm text-coral">{error}</p>}
      {state === 'ok' && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>{counted} stocks read · <b className="text-foreground">{tradable}</b> with a setup right now{skipped.length ? ` · ${skipped.length} skipped (not enough data)` : ''}</span>
            <span>· quantity uses {applied.riskPct}% of {rup(applied.capital)}</span>
            <TvWatchlist small names={rows.map((x) => x.symbol)} file={`${title || sectorKey} leaders`} className="ml-auto" />
          </div>
          <div className="grid gap-2 2xl:grid-cols-2">{rows.map((s, i) => <StockCard key={s.symbol} s={s} rank={i + 1} />)}</div>
          {stocks.length > 5 && <Button variant="soft" size="sm" onClick={() => setAll((v) => !v)}>{all ? 'Show top 5 only' : `Show all ${stocks.length} stocks`}</Button>}
        </>
      )}
    </section>
  )
}

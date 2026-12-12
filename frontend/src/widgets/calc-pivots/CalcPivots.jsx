import { useState } from 'react'
import { Loader2, Waypoints } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'
import { CalcField, CalcGroup, CalcHead, CalcNote, CalcSelect, CalcShell } from '@/components/common'
import { calcPrevDay } from '@/hooks/useCalc'
import { num } from '@/lib/calc/format'
import { pivots } from '@/lib/calc/tools'

const f2 = (v) => (Number(v) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/* One ladder of levels: resistance red above, pivot, support green below. */
function Ladder({ title, levels, spot }) {
  const rows = Object.entries(levels).sort((a, b) => b[1] - a[1])
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-3 shadow-soft">
      <p className="mb-2 px-1 text-sm font-bold">{title}</p>
      <div className="space-y-1">
        {rows.map(([k, v]) => {
          const res = k.startsWith('R') || k === 'TC', sup = k.startsWith('S') || k === 'BC'
          return (
            <div key={k} className={cn('flex items-center justify-between rounded-lg border-l-4 px-3 py-1.5 text-sm tabular-nums',
              res ? 'border-l-danger bg-danger-soft/60' : sup ? 'border-l-success bg-success-soft/60' : 'border-l-primary bg-primary-soft font-bold')}>
              <span className={cn('font-bold', res && 'text-danger', sup && 'text-success')}>{k}</span>
              <span className="font-semibold">{f2(v)}</span>
            </div>
          )
        })}
      </div>
      {spot > 0 && <p className="mt-2 px-1 text-[11px] text-muted-foreground">Spot {f2(spot)}: {rows.find(([, v]) => v <= spot)?.[0] ? `just above ${rows.find(([, v]) => v <= spot)[0]}` : 'below every level'}</p>}
    </div>
  )
}

/* Pivot & Fibonacci levels from yesterday's high / low / close — filled from
   Zerodha for any NSE stock or index, or typed in. */
export function CalcPivots({ className }) {
  const [symbol, setSymbol] = useState('NIFTY')
  const [H, setH] = useState('')
  const [L, setL] = useState('')
  const [C, setC] = useState('')
  const [spot, setSpot] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState('all')
  const p = pivots(num(H), num(L), num(C))

  async function fetchDay() {
    setBusy(true); setMsg('')
    const r = await calcPrevDay(symbol.trim().toUpperCase())
    setBusy(false)
    if (r?.high) { setH(String(r.high)); setL(String(r.low)); setC(String(r.close)); if (r.ltp) setSpot(String(r.ltp)); setMsg(`${r.symbol || symbol} · ${r.date}`) } else setMsg(r?.error || 'Could not get yesterday\'s candle.')
  }

  return (
    <CalcShell className={className} title="Pivot and Fibonacci levels"
      inputs={<>
        <CalcGroup title="Fill from Zerodha" tone="primary">
          <div className="flex items-end gap-2">
            <CalcField className="flex-1" label="Stock / index" type="text" value={symbol} onChange={(v) => setSymbol(v.toUpperCase())} inputClassName="uppercase" />
            <Button size="sm" variant="ink" className="mb-1" onClick={fetchDay} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : 'Get'}</Button>
          </div>
          {msg && <p className="text-xs text-muted-foreground">{msg}</p>}
        </CalcGroup>
        <CalcGroup title="Previous day" tone="sand">
          <div className="grid grid-cols-3 gap-2">
            <CalcField label="High" value={H} onChange={setH} />
            <CalcField label="Low" value={L} onChange={setL} />
            <CalcField label="Close" value={C} onChange={setC} />
          </div>
          <CalcField label="Spot now (optional)" value={spot} onChange={setSpot} />
          <CalcSelect label="Show" value={show} onChange={setShow} options={[{ v: 'all', l: 'All methods' }, { v: 'classic', l: 'Classic' }, { v: 'fibonacci', l: 'Fibonacci' }, { v: 'camarilla', l: 'Camarilla' }]} />
        </CalcGroup>
      </>}
      results={!p ? <CalcNote tone="info">Type yesterday's high, low and close — or press Get to fill them from Zerodha.</CalcNote> : <>
        <CalcHead icon={<Waypoints />} title="Levels for today" right={`CPR ${p.cpr.width.toFixed(2)}% ${p.cpr.width < 0.25 ? '· narrow (trend day likely)' : p.cpr.width > 0.6 ? '· wide (range day likely)' : ''}`} />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {(show === 'all' || show === 'classic') && <Ladder title="Classic pivots" levels={p.classic} spot={num(spot)} />}
          {(show === 'all' || show === 'fibonacci') && <Ladder title="Fibonacci pivots" levels={p.fibonacci} spot={num(spot)} />}
          {(show === 'all' || show === 'camarilla') && <Ladder title="Camarilla" levels={p.camarilla} spot={num(spot)} />}
          {show === 'all' && <Ladder title="Central pivot range (CPR)" levels={{ TC: p.cpr.TC, P: p.cpr.P, BC: p.cpr.BC }} spot={num(spot)} />}
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-3 shadow-soft">
          <p className="mb-2 px-1 text-sm font-bold">Fibonacci retracement of yesterday's range</p>
          <div className="grid grid-cols-[auto_1fr_1fr] gap-x-4 gap-y-1 text-sm tabular-nums">
            <span className="text-xs text-muted-foreground">Level</span><span className="text-xs text-muted-foreground">Pull-back after a rise</span><span className="text-xs text-muted-foreground">Bounce after a fall</span>
            {p.retrace.map((x) => (
              <div key={x.f} className="contents">
                <span className={cn('font-bold', (x.f === 50 || x.f === 61.8) && 'rounded bg-primary-soft px-1')}>{x.f}%</span>
                <span>{f2(x.up)}</span><span>{f2(x.down)}</span>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Red = resistance (selling may come), green = support (buying may come). 50% and 61.8% are the levels most traders watch.</p>
      </>} />
  )
}

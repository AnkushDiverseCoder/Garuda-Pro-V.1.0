import { useState } from 'react'
import { TrendingDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CalcField, CalcGroup, CalcHead, CalcHero, CalcNote, CalcShell, CalcTile, TILE } from '@/components/common'
import { inr, num } from '@/lib/calc/format'
import { RECOVERY_STEPS, recovery } from '@/lib/calc/tools'

const ym = (m) => (m == null ? '—' : m < 12 ? `${Math.ceil(m)} months` : `${(m / 12).toFixed(1)} years`)

/* Loss recovery: a 50% loss needs a 100% gain. Shows why protecting capital
   matters more than chasing returns. */
export function CalcRecovery({ className }) {
  const [capital, setCap] = useState('500000')
  const [loss, setLoss] = useState('20')
  const [monthly, setMonthly] = useState('3')
  const r = recovery(num(loss), num(monthly))
  const left = num(capital) * (1 - Math.min(99, num(loss)) / 100)
  const max = recovery(90, 0).need

  return (
    <CalcShell className={className} title="Loss recovery"
      inputs={<>
        <CalcGroup title="Your loss" tone="coral">
          <CalcField label="Capital before the loss" value={capital} onChange={setCap} suffix="₹" />
          <CalcField label="Loss" value={loss} onChange={setLoss} suffix="%" />
        </CalcGroup>
        <CalcGroup title="Getting it back" tone="primary">
          <CalcField label="Steady return you can make" value={monthly} onChange={setMonthly} suffix="% / month" />
        </CalcGroup>
      </>}
      results={<>
        <CalcHead icon={<TrendingDown />} title="What it takes to come back" />
        <CalcHero label={`After a ${num(loss)}% loss you need`} value={`+${r.need.toFixed(1)}%`} note={`to get from ${inr(left)} back to ${inr(num(capital))}`} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <CalcTile label="Money lost" value={inr(num(capital) - left)} tone="bg-danger-soft" />
          <CalcTile label="Left to trade with" value={inr(left)} tone={TILE.out} />
          <CalcTile label="Time to recover" value={ym(r.months)} note={`at ${num(monthly)}% a month, compounding`} tone={TILE.growth} />
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-soft">
          <p className="mb-3 text-sm font-bold">Loss → gain needed to break even</p>
          <div className="space-y-1.5">
            {RECOVERY_STEPS.map((l) => {
              const x = recovery(l, num(monthly))
              const on = Math.abs(l - num(loss)) < 0.01
              return (
                <div key={l} className={cn('grid grid-cols-[3.5rem_1fr_5rem_5.5rem] items-center gap-2 rounded-lg px-2 py-1 text-sm tabular-nums sm:grid-cols-[4rem_1fr_6rem_7rem]', on && 'bg-primary-soft ring-1 ring-primary')}>
                  <span className="font-bold text-danger">−{l}%</span>
                  <span className="h-3 overflow-hidden rounded-full bg-muted"><span className={cn('block h-full rounded-full', l >= 50 ? 'bg-danger' : l >= 25 ? 'bg-coral' : 'bg-sand')} style={{ width: `${Math.min(100, x.need / max * 100)}%` }} /></span>
                  <span className="text-right font-bold text-success">+{x.need.toFixed(1)}%</span>
                  <span className="text-right text-xs text-muted-foreground">{ym(x.months)}</span>
                </div>
              )
            })}
          </div>
        </div>
        <CalcNote tone={num(loss) >= 30 ? 'bad' : 'info'}>
          Small losses are easy to recover; big ones are not. A 10% loss needs only 11%, but a 50% loss needs 100%. This is why the 1–2% risk-per-trade rule and a hard stop loss matter.
        </CalcNote>
      </>} />
  )
}

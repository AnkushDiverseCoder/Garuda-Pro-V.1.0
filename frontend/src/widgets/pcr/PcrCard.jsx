import { cn } from '@/lib/utils'
import { Card, Slider } from '@/components/ui'
import { usePcr } from '@/hooks/useMarket'

/* Put/Call Ratio on the dotted read-only slider (lo = bearish, hi = bullish). */
export function PcrCard({ lo = 0.5, hi = 1.8, className }) {
  const { data: pcr } = usePcr()
  const has = pcr.value != null
  const mood = !has ? 'Not available' : pcr.value >= 1.2 ? 'Bullish' : pcr.value < 0.9 ? 'Bearish' : 'Neutral'
  return (
    <Card className={cn('p-6', className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">PCR — Put/Call Ratio</h3>
          <p className="mt-1 text-xs text-muted-foreground">NIFTY · expiry {pcr.expiry}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold">{has ? pcr.value.toFixed(2) : '—'}</p>
          <p className="text-xs text-muted-foreground">{mood}</p>
        </div>
      </div>
      {has ? <Slider className="mt-3" disabled value={[pcr.value]} min={lo} max={hi} step={0.01} format={(v) => `PCR ${v.toFixed(2)}`} /> : <div className="mt-3 h-6 rounded-full bg-muted" />}
      <div className="mt-2 flex justify-between text-xs font-semibold"><span>{lo} Bearish</span><span>Bullish {hi}</span></div>
    </Card>
  )
}

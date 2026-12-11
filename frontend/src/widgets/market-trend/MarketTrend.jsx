import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Card, RingGauge, Tooltip } from '@/components/ui'
import { useMarketTrend } from '@/hooks/useMarket'

/* Ring gauge of the Market Trend score (0–100), with the recipe on hover. */
export function MarketTrend({ className }) {
  const { data: trend } = useMarketTrend()
  return (
    <Card className={cn('flex items-center justify-between gap-4 p-6', className)}>
      <div className="min-w-0">
        <h3 className="text-lg font-semibold">Market Trend</h3>
        <p className="mt-1 text-xs text-muted-foreground">Breadth + NIFTY move + PCR</p>
        <Badge variant={trend.score >= 58 ? 'yellow' : trend.score <= 42 ? 'coral' : 'sand'} className="mt-4">{trend.label}</Badge>
        <Tooltip content={`How this is computed:\n${trend.parts.join('\n')}\nStarts at 50 (neutral).`}>
          <button className="mt-4 flex items-center gap-2 text-sm font-semibold">
            How it's computed <span className="flex size-7 items-center justify-center rounded-full bg-hero text-primary"><Info className="size-3.5" /></span>
          </button>
        </Tooltip>
      </div>
      <RingGauge value={trend.score} max={100} label="Score" tag={`${trend.score}/100`} />
    </Card>
  )
}

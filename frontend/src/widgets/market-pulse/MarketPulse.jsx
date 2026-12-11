import { Activity, CalendarDays, TrendingDown, TrendingUp } from 'lucide-react'
import { BubbleLegend, GlowBubbles, PromoCard } from '@/components/ui'
import { useBreadth, useVix } from '@/hooks/useMarket'

/* Sand card: advances / declines / India VIX as glow bubbles (sizes ∝ counts).
   Icons (owner, 11 Dec): advance = green up, decline = red down, VIX = pulse. */
const ICON = {
  adv: <TrendingUp className="text-success" aria-hidden />,
  dec: <TrendingDown className="text-danger" aria-hidden />,
  vix: <Activity className="text-foreground" aria-hidden />,
}
export function MarketPulse({ title = 'Market Pulse for Today', className }) {
  const { data: breadth } = useBreadth()
  const { data: vix } = useVix()
  const { adv, dec } = breadth
  const has = adv != null && dec != null
  const scale = (n) => (has ? Math.round(90 + (n / Math.max(adv, dec, 1)) * 100) : 130)
  const items = [
    { label: 'Advances', icon: ICON.adv, value: has ? adv : '—', tone: 'yellow', size: scale(adv), x: 66, y: 44 },
    { label: 'Declines', icon: ICON.dec, value: has ? dec : '—', tone: 'coral', size: scale(dec), x: 38, y: 68 },
    { label: 'India VIX', icon: ICON.vix, value: vix.value != null ? vix.value.toFixed(2) : '—', tone: 'ink', size: 86, x: 36, y: 22 },
  ]
  return (
    <PromoCard className={className} title={title} description={breadth.universe} icon={<CalendarDays />}>
      <div className="flex h-full flex-col-reverse gap-4 sm:flex-row sm:items-end">
        <BubbleLegend className="shrink-0 sm:pb-4" items={[
          { label: 'Advancing stocks', tone: 'yellow', icon: ICON.adv }, { label: 'Declining stocks', tone: 'coral', icon: ICON.dec }, { label: 'India VIX', tone: 'ink', icon: ICON.vix },
        ]} />
        <GlowBubbles className="h-60 w-full flex-none sm:flex-1" items={items} />
      </div>
    </PromoCard>
  )
}

import { Activity, TrendingDown, TrendingUp } from 'lucide-react'
import { BubbleLegend, GlowBubbles, PromoCard } from '@/components/ui'
import { useBreadth, useVix } from '@/hooks/useMarket'
import { usePulseColours } from '@/hooks/usePulseColours'
import { PulseColourPicker } from './PulseColourPicker'

/* Sand card: advances / declines / India VIX as glow bubbles (sizes ∝ counts).
   Icons (owner, 11 Dec): advance = green up, decline = red down, VIX = pulse.
   Bubble colours: each person picks their own with the palette button (12 Dec). */
const ICON = {
  adv: <TrendingUp className="text-success" aria-hidden />,
  dec: <TrendingDown className="text-danger" aria-hidden />,
  vix: <Activity className="text-foreground" aria-hidden />,
}
export function MarketPulse({ title = 'Market Pulse for Today', className }) {
  const { data: breadth } = useBreadth()
  const { data: vix } = useVix()
  const { colours, setColour, setAll, reset } = usePulseColours()
  const { adv, dec } = breadth
  const has = adv != null && dec != null
  const scale = (n) => (has ? Math.round(90 + (n / Math.max(adv, dec, 1)) * 100) : 130)
  const items = [
    { label: 'Advances', icon: ICON.adv, value: has ? adv : '—', tone: colours.adv, size: scale(adv), x: 66, y: 44 },
    { label: 'Declines', icon: ICON.dec, value: has ? dec : '—', tone: colours.dec, size: scale(dec), x: 38, y: 68 },
    { label: 'India VIX', icon: ICON.vix, value: vix.value != null ? vix.value.toFixed(2) : '—', tone: colours.vix, size: 86, x: 36, y: 22 },
  ]
  return (
    <PromoCard className={className} title={title} description={breadth.universe} 
      corner={<PulseColourPicker colours={colours} onPick={setColour} onLook={setAll} onReset={reset}
        rows={[{ key: 'adv', label: 'Advancing stocks' }, { key: 'dec', label: 'Declining stocks' }, { key: 'vix', label: 'India VIX' }]} />}>
      {/* fills the card's height (it matches the Market Session card beside it);
          legend at the bottom-left, bubbles centred and grown to the space */}
      <div className="flex h-full min-h-60 flex-col-reverse gap-4 sm:flex-row sm:items-end">
        <BubbleLegend className="shrink-0 sm:pb-4" items={[
          { label: 'Advancing stocks', tone: colours.adv, icon: ICON.adv }, { label: 'Declining stocks', tone: colours.dec, icon: ICON.dec }, { label: 'India VIX', tone: colours.vix, icon: ICON.vix },
        ]} />
        <GlowBubbles fit className="h-60 w-full flex-none sm:h-full sm:flex-1" items={items} />
      </div>
    </PromoCard>
  )
}

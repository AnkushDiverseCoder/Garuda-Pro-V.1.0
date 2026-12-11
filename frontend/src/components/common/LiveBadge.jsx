import { Radio } from 'lucide-react'
import { Badge } from '@/components/ui'

/* "Live · Market open" / "Market closed · last prices" — so a number that has
   stopped moving never looks live. `phase` comes from the server ({key,label}). */
export function LiveBadge({ connected, phase, className }) {
  if (!connected) return <Badge variant="sand" className={className}>Live data off — Zerodha not connected</Badge>
  if (!phase) return null
  const open = phase.key === 'open' || phase.key === 'preopen' || phase.key === 'cas'
  return (
    <Badge variant={open ? 'yellow' : 'sand'} className={className} title={phase.note}>
      <Radio className={open ? 'animate-pulse' : ''} />{open ? `Live · ${phase.label}` : `${phase.label} · last prices`}
    </Badge>
  )
}

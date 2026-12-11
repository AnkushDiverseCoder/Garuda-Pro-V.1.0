import { BellRing, TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui'
import { useSectorRotation } from '@/hooks/useSectors'

/* Fresh rotation IN / leadership fading / strength flattening. Hidden when none. */
export function RotationAlerts({ onSelect, className }) {
  const { alerts } = useSectorRotation()
  if (!alerts.length) return null
  return (
    <Card className={cn('p-6', className)}>
      <h3 className="flex items-center gap-2 text-lg font-semibold"><BellRing className="size-5" />Rotation alerts</h3>
      <ul className="mt-3 grid gap-2 xl:grid-cols-2">
        {alerts.map((a, i) => {
          const up = a.type === 'fresh_rotation'
          return (
            <li key={i}>
              <button type="button" onClick={() => onSelect?.(a.sector)} className="flex w-full items-start gap-3 rounded-2xl bg-muted p-3 text-left text-sm hover:bg-muted/70">
                <span className={cn('mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full', up ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
                  {up ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
                </span>
                <span><b>{a.sector}:</b> <span className="text-muted-foreground">{(a.text.split('—')[1] || a.text).trim()}</span></span>
              </button>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

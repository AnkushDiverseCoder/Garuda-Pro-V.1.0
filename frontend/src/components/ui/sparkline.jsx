import { cn } from '@/lib/utils'

/* Tiny line chart. `base` draws a dashed reference line (e.g. 100 = start).
   Colour follows the direction: up = success, down = danger. */
export function Sparkline({ points, width = 110, height = 30, base, className, label }) {
  if (!points || points.length < 2) return <span className={cn('text-xs text-muted-foreground', className)}>—</span>
  const min = Math.min(...points), max = Math.max(...points)
  const span = max - min || 1
  const x = (i) => (i / (points.length - 1)) * (width - 2) + 1
  const y = (v) => height - 3 - ((v - min) / span) * (height - 6)
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p).toFixed(1)}`).join(' ')
  const up = points[points.length - 1] >= points[0]
  const by = base == null ? null : y(Math.min(Math.max(base, min), max))
  return (
    <svg width={width} height={height} className={cn('block', className)} role="img" aria-label={label || (up ? 'Rising line' : 'Falling line')}>
      {by != null && <line x1="1" x2={width - 1} y1={by} y2={by} className="stroke-border" strokeDasharray="2 3" strokeWidth="0.8" />}
      <path d={d} fill="none" className={up ? 'stroke-success' : 'stroke-danger'} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

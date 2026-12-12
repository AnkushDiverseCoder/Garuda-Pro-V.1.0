import { cn } from '@/lib/utils'

/* The Moon for a tithi: `no` = 1–15 Shukla (waxing, lit from the right),
   16–29 Krishna (waning, lit from the left), 30 Amavasya (dark disc).
   Purnima (15) is a full disc. Pure drawing, no data. */
export function MoonPhase({ no, size = 18, className, title }) {
  const r = 10, c = 12
  const waxing = no <= 15
  const f = no >= 30 ? 0 : waxing ? no / 15 : (30 - no) / 15       // lit fraction
  const rx = Math.abs(1 - 2 * f) * r
  const top = `${c},${c - r}`, bot = `${c},${c + r}`
  const lit = f <= 0 ? null : f >= 1 ? 'full'
    : waxing
      ? `M${top} A${r} ${r} 0 0 1 ${bot} A${rx} ${r} 0 0 ${f < 0.5 ? 0 : 1} ${top} Z`
      : `M${top} A${r} ${r} 0 0 0 ${bot} A${rx} ${r} 0 0 ${f < 0.5 ? 1 : 0} ${top} Z`
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={cn('shrink-0', className)} role="img" aria-label={title || 'Moon phase'}>
      {title && <title>{title}</title>}
      <circle cx={c} cy={c} r={r} className={no >= 30 ? 'fill-ink stroke-ink' : 'fill-muted-foreground/25 stroke-muted-foreground/40'} strokeWidth="1" />
      {lit === 'full' && <circle cx={c} cy={c} r={r} className="fill-primary stroke-primary" strokeWidth="1" />}
      {lit && lit !== 'full' && <path d={lit} className="fill-primary" />}
    </svg>
  )
}

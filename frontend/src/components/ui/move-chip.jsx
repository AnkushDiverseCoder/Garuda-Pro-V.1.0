import { cn } from '@/lib/utils'

/* Up / down figure as a SOLID pill: white text on full green / red, with a
   solid ▲ / ▼. Use it for any market move or P/L shown on a dark panel —
   thin green / red text is hard to read there (owner, 12 Dec 2026).
   `value` decides the colour (>0 up, <0 down, 0 / null neutral);
   `arrow={false}` drops the ▲ / ▼ when the text already says it. */
export function MoveChip({ value, children, arrow = true, className }) {
  const up = value > 0, down = value < 0
  return (
    <span className={cn('inline-flex max-w-full items-center gap-1 truncate rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums',
      up ? 'bg-success text-white' : down ? 'bg-danger text-white' : 'bg-white/15 text-current', className)}>
      {arrow && (up || down) && <span aria-hidden>{up ? '▲' : '▼'}</span>}
      {children}
    </span>
  )
}

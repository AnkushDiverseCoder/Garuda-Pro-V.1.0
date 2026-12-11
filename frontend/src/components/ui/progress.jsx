import { cn } from '@/lib/utils'

const FILL = { yellow: 'bg-yellow-bar', coral: 'bg-coral-bar', ink: 'bg-ink-bar', green: 'bg-success', red: 'bg-danger' }

/* Chunky bar: filled part shows its % inside, the rest is a cream well.
   tone = yellow | coral | ink */
export function Progress({ value = 0, tone = 'yellow', showScale = true, showValue = true, className }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('w-full', className)}>
      {showScale && (
        <div className="mb-1 flex justify-between text-[10px] font-medium text-muted-foreground">
          <span>0%</span><span>100%</span>
        </div>
      )}
      <div className="flex h-8 w-full gap-1" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div
          className={cn('flex items-center justify-end rounded-full px-3 text-xs font-bold transition-[width] duration-500',
            FILL[tone] || FILL.yellow, tone === 'yellow' ? 'text-primary-foreground' : 'text-white')}
          style={{ width: `${Math.max(v, 12)}%` }}
        >
          {showValue && `${Math.round(v)}%`}
        </div>
        {v < 100 && <div className="flex-1 rounded-full bg-muted" />}
      </div>
    </div>
  )
}

/* Be.run "Sessions completed" bar: a row of small pill segments. */
export function SegmentedProgress({ value = 0, max = 10, tone = 'coral', className, label }) {
  const on = { coral: 'bg-coral', yellow: 'bg-primary', ink: 'bg-ink', green: 'bg-success', red: 'bg-danger' }[tone]
  return (
    <span className={cn('inline-flex items-center gap-2', className)} role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <span className="flex gap-[3px]">
        {Array.from({ length: max }).map((_, i) => (
          <span key={i} className={cn('h-3 w-[5px] rounded-full', i < value ? on : 'bg-border')} />
        ))}
      </span>
    </span>
  )
}

/* Thin bar for compact lists */
export function ThinBar({ value = 0, tone = 'yellow', className }) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}>
      <div className={cn('h-full rounded-full', FILL[tone] || FILL.yellow)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

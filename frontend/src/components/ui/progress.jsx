import { cn } from '@/lib/utils'

/* Chunky progress bar from the stat cards: filled part shows its % inside,
   the rest is a grey well. tone = green | orange. */
export function Progress({ value = 0, tone = 'green', showScale = true, showValue = true, className }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('w-full', className)}>
      {showScale && (
        <div className="mb-1 flex justify-between text-[10px] font-medium text-muted-foreground">
          <span>0%</span><span>100%</span>
        </div>
      )}
      <div className="flex h-9 w-full gap-1" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <div
          className={cn(
            'flex items-end justify-end rounded-lg px-2 pb-1 text-xs font-semibold text-white transition-[width] duration-500',
            tone === 'orange' ? 'bg-orange-bar' : 'bg-green-bar',
          )}
          style={{ width: `${Math.max(v, 8)}%` }}
        >
          {showValue && `${Math.round(v)}%`}
        </div>
        {v < 100 && <div className="flex-1 rounded-lg bg-muted" />}
      </div>
    </div>
  )
}

/* Thin bar for lists (breadth, movers) */
export function ThinBar({ value = 0, tone = 'green', className }) {
  const color = { green: 'bg-success', orange: 'bg-primary', red: 'bg-danger', violet: 'bg-violet' }[tone]
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}>
      <div className={cn('h-full rounded-full', color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

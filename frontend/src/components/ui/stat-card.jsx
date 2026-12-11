import { cn } from '@/lib/utils'
import { Card } from './card'
import { Button } from './button'
import { Progress } from './progress'

/* "GPU Count 4/5  [Increase Limit]" style stat card.
   value + of (e.g. 32 / 64 GiB), optional action pill, icon, progress bar. */
export function StatCard({ title, value, of, unit, icon, action, onAction, progress, tone = 'yellow', hint, className, children, cardTone }) {
  return (
    <Card tone={cardTone} className={cn('flex flex-col gap-3 p-6', className)}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-base font-semibold">{title}</span>
        {action && (
          <Button variant="soft" size="sm" className="h-7 px-2.5 text-[11px]" onClick={onAction}>
            {action}
          </Button>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="text-4xl font-bold leading-none tracking-tight">
          {value}
          {of != null && <span className="text-muted-foreground/50">/{of}</span>}
          {unit && <span className="ml-1 text-xl font-semibold text-muted-foreground/60">{unit}</span>}
        </div>
        {icon && <span className="flex size-10 items-center justify-center rounded-full bg-hero text-primary [&_svg]:size-5">{icon}</span>}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {progress != null && <Progress value={progress} tone={tone} />}
      {children}
    </Card>
  )
}

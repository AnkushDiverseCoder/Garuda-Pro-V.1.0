import { cn } from '@/lib/utils'
import { Card } from './card'
import { Button } from './button'
import { Progress } from './progress'

/* "GPU Count 4/5  [Increase Limit]" style stat card.
   value + of (e.g. 32 / 64 GiB), optional action pill, icon, progress bar. */
export function StatCard({ title, value, of, unit, icon, action, onAction, progress, tone = 'green', hint, className, children }) {
  return (
    <Card className={cn('flex flex-col gap-3 p-5', className)}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">{title}</span>
        {action && (
          <Button variant="soft" size="sm" className="h-7 px-2.5 text-[11px]" onClick={onAction}>
            {action}
          </Button>
        )}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="text-4xl font-bold leading-none tracking-tight">
          {value}
          {of != null && <span className="text-muted-foreground/60">/{of}</span>}
          {unit && <span className="ml-1 text-2xl font-semibold text-muted-foreground/50">{unit}</span>}
        </div>
        {icon && <span className={cn('[&_svg]:size-6', tone === 'orange' ? 'text-primary' : 'text-success')}>{icon}</span>}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {progress != null && <Progress value={progress} tone={tone} />}
      {children}
    </Card>
  )
}

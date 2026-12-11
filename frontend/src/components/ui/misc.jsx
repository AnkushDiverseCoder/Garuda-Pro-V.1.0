import { cn } from '@/lib/utils'

export const Separator = ({ className, vertical }) => (
  <div role="separator" className={cn('shrink-0 bg-border', vertical ? 'h-full w-px' : 'h-px w-full', className)} />
)

export const Skeleton = ({ className }) => <div className={cn('animate-pulse rounded-lg bg-muted', className)} />

/* Inline notice — tone: info | success | warning | danger */
export function Alert({ tone = 'info', icon, title, children, className }) {
  const t = {
    info: 'border-sand bg-sand-soft text-foreground [&>svg]:text-foreground',
    success: 'border-success/30 bg-success-soft text-foreground [&>svg]:text-success',
    warning: 'border-primary/50 bg-primary-soft text-foreground [&>svg]:text-foreground',
    danger: 'border-danger/30 bg-danger-soft text-foreground [&>svg]:text-danger',
  }[tone]
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-2xl border p-3.5 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0', t, className)}>
      {icon}
      <div>
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-muted-foreground">{children}</div>}
      </div>
    </div>
  )
}

/* Coloured round icon chip (Deploy Model tiles, step icons) */
export function IconTile({ children, tone = 'muted', className }) {
  const t = { muted: 'bg-muted text-foreground', yellow: 'bg-primary text-primary-foreground', coral: 'bg-coral-soft text-coral', sand: 'bg-sand-soft text-foreground', ink: 'bg-hero text-primary' }[tone]
  return <span className={cn('inline-flex size-10 items-center justify-center rounded-full [&_svg]:size-5', t, className)}>{children}</span>
}

export function Kbd({ className, ...p }) {
  return <kbd className={cn('rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground', className)} {...p} />
}

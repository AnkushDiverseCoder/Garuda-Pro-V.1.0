import { cn } from '@/lib/utils'

export const Separator = ({ className, vertical }) => (
  <div role="separator" className={cn('shrink-0 bg-border', vertical ? 'h-full w-px' : 'h-px w-full', className)} />
)

export const Skeleton = ({ className }) => <div className={cn('animate-pulse rounded-lg bg-muted', className)} />

/* Inline notice — tone: info | success | warning | danger */
export function Alert({ tone = 'info', icon, title, children, className }) {
  const t = {
    info: 'border-violet/30 bg-violet-soft/60 text-foreground [&>svg]:text-violet',
    success: 'border-success/30 bg-success-soft text-foreground [&>svg]:text-success',
    warning: 'border-warning/30 bg-warning-soft text-foreground [&>svg]:text-warning',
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
  const t = { muted: 'bg-muted text-foreground', orange: 'bg-primary-soft text-primary', green: 'bg-success-soft text-success', violet: 'bg-violet-soft text-violet', ink: 'bg-ink text-ink-foreground' }[tone]
  return <span className={cn('inline-flex size-10 items-center justify-center rounded-xl [&_svg]:size-5', t, className)}>{children}</span>
}

export function Kbd({ className, ...p }) {
  return <kbd className={cn('rounded-md border border-border bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground', className)} {...p} />
}

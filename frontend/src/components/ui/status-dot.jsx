import { cn } from '@/lib/utils'

const tone = {
  active: { dot: 'bg-success', ring: 'bg-success/30', label: 'Active' },
  pending: { dot: 'bg-warning', ring: 'bg-warning/30', label: 'Pending' },
  stopped: { dot: 'bg-muted-foreground', ring: 'bg-muted-foreground/20', label: 'Stopped' },
  error: { dot: 'bg-danger', ring: 'bg-danger/30', label: 'Error' },
  online: { dot: 'bg-success', ring: 'bg-success/30', label: 'Online' },
}

/* Status dot + label: green Active, orange Pending (pulse = live). */
export function StatusDot({ status = 'active', label, pulse = false, className }) {
  const t = tone[status] || tone.active
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm font-medium', className)}>
      <span className="relative flex size-2">
        {pulse && <span className={cn('absolute inline-flex size-full animate-ping rounded-full', t.ring)} />}
        <span className={cn('relative inline-flex size-2 rounded-full', t.dot)} />
      </span>
      {label ?? t.label}
    </span>
  )
}

/* "● ● ● 3 of 3" replica dots */
export function DotMeter({ value, max, className }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-sm font-medium', className)}>
      <span className="flex gap-0.5">
        {Array.from({ length: max }).map((_, i) => (
          <span key={i} className={cn('size-1.5 rounded-full', i < value ? 'bg-success' : 'bg-border')} />
        ))}
      </span>
      {value} of {max}
    </span>
  )
}

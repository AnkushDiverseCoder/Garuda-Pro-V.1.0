import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/* Compact native select ("All ▾", "Status 5/5 ▾", "Group ▾") — native so it
   is perfect on phones. */
export function Select({ className, children, label, ...props }) {
  return (
    <div className={cn('relative inline-flex items-center', className)}>
      {label && <span className="pointer-events-none absolute left-3 text-xs font-semibold">{label}</span>}
      <select
        className={cn(
          'h-9 w-full appearance-none rounded-full border border-input bg-card pr-9 text-xs font-semibold shadow-soft',
          'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15',
          label ? 'pl-16' : 'pl-4',
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted-foreground" />
    </div>
  )
}

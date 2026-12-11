import { forwardRef } from 'react'
import { Search } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Input = forwardRef(function Input({ className, type = 'text', ...props }, ref) {
  return (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-10 w-full rounded-full border border-input bg-card px-4 text-sm shadow-soft transition-colors',
        'placeholder:text-muted-foreground/70 focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
})

/* "Type to search…" pill search bar */
export const SearchInput = forwardRef(function SearchInput({ className, wrapperClassName, shortcut, ...props }, ref) {
  return (
    <div className={cn('relative', wrapperClassName)}>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input ref={ref} type="search" placeholder="Type to search..." className={cn('bg-muted/70 pl-10 shadow-none', shortcut && 'pr-12', className)} {...props} />
      {shortcut && (
        <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
          {shortcut}
        </kbd>
      )}
    </div>
  )
})

export function Label({ className, ...props }) {
  return <label className={cn('text-sm font-semibold leading-none', className)} {...props} />
}

export function Textarea({ className, ...props }) {
  return (
    <textarea
      className={cn(
        'flex min-h-[90px] w-full rounded-2xl border border-input bg-card px-4 py-3 text-sm shadow-soft',
        'placeholder:text-muted-foreground/70 focus-visible:border-primary/60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15',
        className,
      )}
      {...props}
    />
  )
}

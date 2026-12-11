import { forwardRef } from 'react'
import * as T from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

/* Pill tabs ("About | API examples | Playground") — active = black pill. */
export const Tabs = T.Root
export const TabsList = forwardRef(function TabsList({ className, ...p }, ref) {
  return <T.List ref={ref} className={cn('inline-flex items-center gap-1.5 overflow-x-auto scrollbar-none', className)} {...p} />
})
export const TabsTrigger = forwardRef(function TabsTrigger({ className, ...p }, ref) {
  return (
    <T.Trigger
      ref={ref}
      className={cn(
        'inline-flex h-9 items-center justify-center whitespace-nowrap rounded-full border border-border bg-card px-4 text-xs font-semibold text-muted-foreground transition-all',
        'hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        'data-[state=active]:border-ink data-[state=active]:bg-ink data-[state=active]:text-ink-foreground',
        className,
      )}
      {...p}
    />
  )
})
export const TabsContent = forwardRef(function TabsContent({ className, ...p }, ref) {
  return <T.Content ref={ref} className={cn('mt-4 animate-fade-in focus-visible:outline-none', className)} {...p} />
})

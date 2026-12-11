import { forwardRef } from 'react'
import * as P from '@radix-ui/react-popover'
import { cn } from '@/lib/utils'

export const Popover = P.Root
export const PopoverTrigger = P.Trigger
export const PopoverAnchor = P.Anchor
export const PopoverClose = P.Close
export const PopoverContent = forwardRef(function PopoverContent({ className, align = 'start', sideOffset = 6, ...p }, ref) {
  return (
    <P.Portal>
      <P.Content
        ref={ref}
        align={align}
        sideOffset={sideOffset}
        className={cn('z-50 animate-fade-in rounded-2xl border border-border bg-popover p-3 text-popover-foreground shadow-lift outline-none', className)}
        {...p}
      />
    </P.Portal>
  )
})

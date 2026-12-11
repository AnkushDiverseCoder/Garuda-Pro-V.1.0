import { forwardRef } from 'react'
import * as D from '@radix-ui/react-dropdown-menu'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export const DropdownMenu = D.Root
export const DropdownMenuTrigger = D.Trigger
export const DropdownMenuGroup = D.Group

export const DropdownMenuContent = forwardRef(function DropdownMenuContent({ className, sideOffset = 6, align = 'end', ...p }, ref) {
  return (
    <D.Portal>
      <D.Content
        ref={ref}
        sideOffset={sideOffset}
        align={align}
        className={cn('z-50 min-w-[10rem] animate-fade-in rounded-2xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lift', className)}
        {...p}
      />
    </D.Portal>
  )
})

export const DropdownMenuItem = forwardRef(function DropdownMenuItem({ className, destructive, ...p }, ref) {
  return (
    <D.Item
      ref={ref}
      className={cn(
        'relative flex cursor-pointer select-none items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium outline-none transition-colors',
        'focus:bg-muted data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:text-muted-foreground',
        destructive && 'text-danger focus:bg-danger-soft [&_svg]:text-danger',
        className,
      )}
      {...p}
    />
  )
})

export const DropdownMenuCheckItem = ({ checked, children, className, ...p }) => (
  <DropdownMenuItem className={cn('justify-between', className)} {...p}>
    <span className="flex items-center gap-2.5">{children}</span>
    {checked && <Check className="!text-foreground" />}
  </DropdownMenuItem>
)

export const DropdownMenuLabel = ({ className, ...p }) => (
  <D.Label className={cn('px-3 py-1.5 text-xs font-semibold text-muted-foreground', className)} {...p} />
)
export const DropdownMenuSeparator = ({ className, ...p }) => (
  <D.Separator className={cn('-mx-1.5 my-1.5 h-px bg-border', className)} {...p} />
)

import { forwardRef } from 'react'
import * as D from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export const Dialog = D.Root
export const DialogTrigger = D.Trigger
export const DialogClose = D.Close

/* side="right" turns it into a slide-in sheet (mobile menu). */
export const DialogContent = forwardRef(function DialogContent({ className, children, side, ...p }, ref) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] animate-fade-in" />
      <D.Content
        ref={ref}
        className={cn(
          'fixed z-50 border border-border bg-card p-6 shadow-lift animate-fade-in focus:outline-none',
          side === 'right'
            ? 'inset-y-0 right-0 h-full w-[86%] max-w-sm overflow-y-auto rounded-l-2xl'
            : 'left-1/2 top-1/2 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl',
          className,
        )}
        {...p}
      >
        {children}
        <D.Close className="absolute right-4 top-4 rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close">
          <X className="size-4" />
        </D.Close>
      </D.Content>
    </D.Portal>
  )
})
export const DialogHeader = ({ className, ...p }) => <div className={cn('mb-4 space-y-1.5 pr-6', className)} {...p} />
export const DialogTitle = ({ className, ...p }) => <D.Title className={cn('text-lg font-bold tracking-tight', className)} {...p} />
export const DialogDescription = ({ className, ...p }) => <D.Description className={cn('text-sm text-muted-foreground', className)} {...p} />
export const DialogFooter = ({ className, ...p }) => <div className={cn('mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)} {...p} />

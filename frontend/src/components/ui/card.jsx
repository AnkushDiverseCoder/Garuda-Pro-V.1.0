import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

/* Soft rounded white card with a subtle shadow. `inset` = the grey well style
   used for catalog tiles inside a bigger card. */
export const Card = forwardRef(function Card({ className, inset = false, ...props }, ref) {
  return (
    <div
      ref={ref}
      className={cn(
        'rounded-2xl text-card-foreground',
        inset ? 'border border-border bg-muted/60' : 'border border-border/70 bg-card shadow-soft',
        className,
      )}
      {...props}
    />
  )
})

export const CardHeader = ({ className, ...p }) => (
  <div className={cn('flex items-start justify-between gap-3 p-5 pb-3', className)} {...p} />
)

/* `dot` = the small coloured square before titles ("■ Models Catalog") */
export const CardTitle = ({ className, dot, children, ...p }) => (
  <h3 className={cn('flex items-center gap-2 text-[15px] font-semibold leading-tight tracking-tight', className)} {...p}>
    {dot && <span className={cn('size-3.5 rounded-[4px]', dotColor[dot] || dot)} aria-hidden />}
    {children}
  </h3>
)
const dotColor = { violet: 'bg-violet/70', orange: 'bg-primary', green: 'bg-success', peach: 'bg-peach-soft', lime: 'bg-lime-soft' }

export const CardDescription = ({ className, ...p }) => (
  <p className={cn('text-sm text-muted-foreground', className)} {...p} />
)
export const CardContent = ({ className, ...p }) => <div className={cn('p-5 pt-0', className)} {...p} />
export const CardFooter = ({ className, ...p }) => (
  <div className={cn('flex items-center gap-2 p-5 pt-0', className)} {...p} />
)

import { forwardRef } from 'react'
import { cn } from '@/lib/utils'

/* Big soft rounded card. tone: default (white) | sand (taupe) | dark (charcoal).
   `inset` = the cream well used for list rows inside a card. */
const TONE = {
  default: 'border border-border/60 bg-card shadow-soft',
  sand: 'bg-sand-card text-sand-foreground',
  dark: 'bg-hero text-hero-foreground shadow-lift',
}
export const Card = forwardRef(function Card({ className, inset = false, tone = 'default', ...props }, ref) {
  return (
    <div
      ref={ref}
      className={cn(
        'rounded-2xl text-card-foreground',
        inset ? 'rounded-xl bg-muted' : TONE[tone],
        className,
      )}
      {...props}
    />
  )
})

export const CardHeader = ({ className, ...p }) => (
  <div className={cn('flex items-start justify-between gap-3 p-6 pb-3', className)} {...p} />
)

/* `dot` = the small coloured square before titles ("■ Models Catalog") */
export const CardTitle = ({ className, dot, children, ...p }) => (
  <h3 className={cn('flex items-center gap-2 text-lg font-semibold leading-tight tracking-tight', className)} {...p}>
    {dot && <span className={cn('size-3 rounded-full', dotColor[dot] || dot)} aria-hidden />}
    {children}
  </h3>
)
const dotColor = { yellow: 'bg-primary', coral: 'bg-coral', ink: 'bg-ink', sand: 'bg-sand', green: 'bg-success', red: 'bg-danger' }

export const CardDescription = ({ className, ...p }) => (
  <p className={cn('text-sm text-muted-foreground', className)} {...p} />
)
export const CardContent = ({ className, ...p }) => <div className={cn('p-6 pt-0', className)} {...p} />
export const CardFooter = ({ className, ...p }) => (
  <div className={cn('flex items-center gap-2 p-6 pt-0', className)} {...p} />
)

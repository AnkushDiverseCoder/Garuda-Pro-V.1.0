import { forwardRef } from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/* Buttons (Be.run palette):
   default = butter-yellow CTA      ink   = black pill ("Upgrade", "Top-Up")
   coral   = coral accent CTA       soft  = outline pill ("Increase Limit")
   outline / secondary / ghost / link = neutral helpers */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-all ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ' +
    'disabled:pointer-events-none disabled:opacity-50 active:scale-[.98] [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-yellow-grad text-primary-foreground shadow-glow hover:brightness-[1.03]',
        coral: 'bg-coral-grad text-white hover:brightness-105',
        ink: 'bg-ink text-ink-foreground hover:bg-ink/85',
        soft: 'border border-foreground/15 bg-card text-foreground hover:bg-primary-soft hover:border-primary',
        outline: 'border border-input bg-card text-foreground shadow-soft hover:bg-muted',
        secondary: 'bg-muted text-foreground hover:bg-muted/70',
        ghost: 'text-foreground hover:bg-muted',
        success: 'bg-success text-white hover:bg-success/90',
        danger: 'bg-danger text-white hover:bg-danger/90',
        link: 'text-foreground underline underline-offset-4 decoration-primary decoration-2 hover:decoration-coral px-0 h-auto',
      },
      size: {
        sm: 'h-8 px-3.5 text-xs rounded-full',
        default: 'h-11 px-6 text-sm rounded-full',
        lg: 'h-12 px-7 text-base rounded-full',
        icon: 'h-10 w-10 rounded-full',
        'icon-sm': 'h-7 w-7 rounded-full [&_svg]:size-3.5',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export const Button = forwardRef(function Button({ className, variant, size, asChild = false, ...props }, ref) {
  const Comp = asChild ? Slot : 'button'
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
})

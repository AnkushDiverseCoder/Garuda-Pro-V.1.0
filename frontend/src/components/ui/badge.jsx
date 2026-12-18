import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/* Small coloured category tags (butter / coral / sand / ink) and neutral chips. */
export const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap font-semibold [&_svg]:size-3',
  {
    variants: {
      variant: {
        neutral: 'border border-border bg-card text-foreground',
        muted: 'bg-muted text-muted-foreground',
        butter: 'bg-primary-soft text-foreground',
        yellow: 'bg-primary text-primary-foreground',
        coral: 'bg-coral-soft text-coral',
        sand: 'bg-sand-soft text-foreground',
        ink: 'bg-info-soft text-info',      // light blue — owner, 18 Dec 2026: no black labels
        success: 'bg-success-soft text-success',
        warning: 'bg-warning-soft text-warning',
        danger: 'bg-danger-soft text-danger',
      },
      shape: {
        pill: 'rounded-full px-2.5 py-0.5 text-[11px]',
        tag: 'rounded-full px-2.5 py-1 text-[10px] uppercase tracking-wide',
      },
    },
    defaultVariants: { variant: 'neutral', shape: 'pill' },
  },
)

export function Badge({ className, variant, shape, ...props }) {
  return <span className={cn(badgeVariants({ variant, shape }), className)} {...props} />
}

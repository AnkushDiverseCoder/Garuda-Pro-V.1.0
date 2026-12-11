import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

/* Small coloured category tags ("SPEECH RECOGNITION", "IMAGE GENERATION"…)
   and neutral chips ("By: Open AI", "ID"). */
export const badgeVariants = cva(
  'inline-flex items-center gap-1 whitespace-nowrap font-semibold [&_svg]:size-3',
  {
    variants: {
      variant: {
        neutral: 'border border-border bg-card text-foreground',
        muted: 'bg-muted text-muted-foreground',
        violet: 'bg-violet-soft text-violet dark:text-violet',
        peach: 'bg-peach-soft text-peach',
        lime: 'bg-lime-soft text-lime',
        orange: 'bg-primary-soft text-primary',
        success: 'bg-success-soft text-success',
        warning: 'bg-warning-soft text-warning',
        danger: 'bg-danger-soft text-danger',
        ink: 'bg-ink text-ink-foreground',
      },
      shape: {
        pill: 'rounded-full px-2.5 py-0.5 text-[11px]',
        tag: 'rounded-[4px] px-2 py-0.5 text-[10px] uppercase tracking-wide',
      },
    },
    defaultVariants: { variant: 'neutral', shape: 'pill' },
  },
)

export function Badge({ className, variant, shape, ...props }) {
  return <span className={cn(badgeVariants({ variant, shape }), className)} {...props} />
}

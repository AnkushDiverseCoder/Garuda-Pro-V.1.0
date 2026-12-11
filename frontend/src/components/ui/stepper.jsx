import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

/* Vertical stepper: done = dark circle + yellow tick, current = yellow, upcoming = grey.
   steps: [{ title, icon? }], current = index */
export function Stepper({ steps, current = 0, className, orientation = 'vertical' }) {
  const vertical = orientation === 'vertical'
  return (
    <ol className={cn(vertical ? 'flex flex-col' : 'flex items-start', className)}>
      {steps.map((s, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'todo'
        const last = i === steps.length - 1
        return (
          <li key={i} className={cn('relative flex', vertical ? 'gap-3 pb-6 last:pb-0' : 'flex-1 flex-col items-center gap-2 text-center')}>
            {!last && (
              <span aria-hidden className={cn('absolute', vertical ? 'left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5' : 'left-[calc(50%+22px)] top-5 h-0.5 w-[calc(100%-44px)]',
                i < current ? 'bg-coral' : 'bg-border')} />
            )}
            <span className={cn('relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full border-2 bg-card text-sm font-bold [&_svg]:size-4',
              state === 'done' && 'border-hero bg-hero text-primary',
              state === 'current' && 'border-primary bg-primary text-primary-foreground shadow-glow ring-4 ring-primary/25',
              state === 'todo' && 'border-border text-muted-foreground')}>
              {s.icon ?? i + 1}
              {state === 'done' && (
                <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-card"><Check className="!size-2.5" strokeWidth={4} /></span>
              )}
            </span>
            <span className={cn('pt-2 text-sm font-semibold', state === 'todo' ? 'text-muted-foreground' : state === 'current' ? 'text-coral' : 'text-foreground', !vertical && 'pt-0 text-xs')}>
              {s.title}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

import { forwardRef } from 'react'
import * as S from '@radix-ui/react-slider'
import { cn } from '@/lib/utils'

/* "Parameter 1" slider: green→orange gradient fill, tick marks, value bubble. */
export const Slider = forwardRef(function Slider({ className, ticks = 20, showValue = true, ...props }, ref) {
  const val = (props.value ?? props.defaultValue ?? [0])[0]
  return (
    <div className={cn('w-full', className)}>
      <S.Root ref={ref} className="relative flex h-8 w-full touch-none select-none items-center" {...props}>
        <S.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-muted">
          <S.Range className="absolute h-full rounded-full bg-gradient-to-r from-success via-[#9FD45A] to-primary" />
        </S.Track>
        <S.Thumb
          aria-label="Value"
          className="relative block size-5 rounded-full border-[3px] border-primary bg-card shadow-orange transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
        >
          {showValue && (
            <span className="absolute -top-8 left-1/2 -translate-x-1/2 rounded-md bg-ink px-1.5 py-0.5 text-[10px] font-semibold text-ink-foreground">
              {val}
            </span>
          )}
        </S.Thumb>
      </S.Root>
      {ticks > 0 && (
        <div className="mt-1 flex justify-between px-0.5" aria-hidden>
          {Array.from({ length: ticks + 1 }).map((_, i) => (
            <span key={i} className={cn('w-px bg-border', i % 5 === 0 ? 'h-2.5' : 'h-1.5')} />
          ))}
        </div>
      )}
    </div>
  )
})

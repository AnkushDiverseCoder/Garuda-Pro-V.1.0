import { forwardRef } from 'react'
import * as S from '@radix-ui/react-slider'
import { cn } from '@/lib/utils'

/* Be.run "Weight Loss Plan" slider: thick dark fill, dotted remainder,
   dark value bubble above the knob. format(v) shapes the bubble text. */
export const Slider = forwardRef(function Slider({ className, showValue = true, format = (v) => v, ...props }, ref) {
  const val = (props.value ?? props.defaultValue ?? [0])[0]
  return (
    <div className={cn('w-full pt-7', className)}>
      <S.Root ref={ref} className="relative flex h-5 w-full touch-none select-none items-center" {...props}>
        <S.Track className="relative h-3 w-full grow rounded-full bg-[radial-gradient(circle,hsl(var(--muted-foreground)/.35)_1.5px,transparent_2px)] bg-[length:14px_100%] bg-repeat-x [background-position:center]">
          <S.Range className="absolute h-full rounded-full bg-ink-bar shadow-knob" />
        </S.Track>
        <S.Thumb aria-label="Value" className="relative block h-5 w-2 rounded-full bg-card shadow-lift ring-2 ring-ink transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary">
          {showValue && (
            <span className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2 py-1 text-[10px] font-semibold text-ink-foreground">
              {format(val)}
            </span>
          )}
        </S.Thumb>
      </S.Root>
    </div>
  )
})

/* Two-knob range slider (min – max) in the same look. value = [lo, hi]. */
export const RangeSlider = forwardRef(function RangeSlider({ className, ...props }, ref) {
  return (
    <S.Root ref={ref} className={cn('relative flex h-5 w-full touch-none select-none items-center', className)} {...props}>
      <S.Track className="relative h-1.5 w-full grow rounded-full bg-muted">
        <S.Range className="absolute h-full rounded-full bg-ink" />
      </S.Track>
      {[0, 1].map((i) => (
        <S.Thumb key={i} aria-label={i ? 'Maximum' : 'Minimum'}
          className="block size-4 rounded-full border-2 border-ink bg-card shadow-soft transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/40" />
      ))}
    </S.Root>
  )
})

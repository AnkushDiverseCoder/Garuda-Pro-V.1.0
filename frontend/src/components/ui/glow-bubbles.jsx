import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/* Bubble colours. Every colour is a theme token, so light + dark both work.
   `dark: true` = a dark bubble that needs light text. The owner can pick any
   of these per bubble (Market Pulse colour button, 12 Dec 2026). */
export const BUBBLE_TONES = {
  yellow: { label: 'Yellow', color: 'hsl(var(--primary))' },
  coral: { label: 'Coral', color: 'hsl(var(--coral))' },
  green: { label: 'Green', color: 'hsl(var(--success))' },
  red: { label: 'Red', color: 'hsl(var(--danger))' },
  blue: { label: 'Blue', color: 'hsl(var(--pulse-blue))' },
  violet: { label: 'Purple', color: 'hsl(var(--pulse-violet))' },
  teal: { label: 'Teal', color: 'hsl(var(--pulse-teal))' },
  ink: { label: 'Black', color: 'hsl(var(--hero))', dark: true },
}
const toneOf = (t) => BUBBLE_TONES[t] || BUBBLE_TONES.yellow

/* Soft glow: lighter centre, solid ring, fading edge. */
const glow = (c, dark) => dark
  ? `radial-gradient(circle at 40% 35%, color-mix(in srgb, ${c} 78%, white) 0%, ${c} 55%, ${c} 70%, transparent 72%)`
  : `radial-gradient(circle at 50% 45%, color-mix(in srgb, ${c} 72%, white) 0%, ${c} 45%, color-mix(in srgb, ${c} 60%, transparent) 70%, transparent 72%)`

/* Be.run blurred value bubbles. items: [{ label, value, tone, size(px), x%, y% }]
   Sizes are proportional — pass what matters (e.g. advances vs declines).
   `fit` = grow the bubbles with the box (up to 1.7×) when a tall card gives
   them more room, so they never sit small in an empty corner. */
export function GlowBubbles({ items, className, fit = false }) {
  const ref = useRef(null)
  const [k, setK] = useState(1)
  useEffect(() => {
    if (!fit || !ref.current) return undefined
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect
      setK(Math.max(1, Math.min(1.7, height / 240, width / 380)))
    })
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [fit])
  return (
    <div ref={ref} className={cn('relative h-56 w-full', className)}>
      {items.map((b) => {
        const t = toneOf(b.tone)
        const size = Math.round(b.size * k)
        return (
          <div
            key={b.label}
            className={cn('absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full text-center transition-[transform,background] duration-300 hover:scale-[1.03]',
              t.dark ? 'text-hero-foreground shadow-knob' : 'text-primary-foreground')}
            style={{ width: size, height: size, left: `${b.x}%`, top: `${b.y}%`, background: glow(t.color, t.dark) }}
            title={b.title}
          >
            {b.icon && <span className="mb-1.5 flex size-7 items-center justify-center rounded-full bg-card shadow-soft [&_svg]:size-4">{b.icon}</span>}
            <span className="text-base font-bold leading-none">{b.value}</span>
            <span className="mt-1 text-[11px] font-medium opacity-75">{b.label}</span>
          </div>
        )
      })}
    </div>
  )
}

/* One colour pill, as used in the legend and the colour picker. */
export function BubbleSwatch({ tone, className }) {
  const t = toneOf(tone)
  return <span className={cn('h-2.5 w-7 rounded-full shadow-soft', t.dark && 'ring-1 ring-white/20', className)} style={{ background: t.color }} />
}

/* Legend with little pill swatches (+ an optional icon per item) */
export function BubbleLegend({ items, className }) {
  return (
    <ul className={cn('space-y-3 text-xs font-medium', className)}>
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-3">
          <BubbleSwatch tone={i.tone} />
          {i.icon && <span className="flex size-6 items-center justify-center rounded-full bg-card shadow-soft [&_svg]:size-3.5">{i.icon}</span>}
          {i.label}
        </li>
      ))}
    </ul>
  )
}

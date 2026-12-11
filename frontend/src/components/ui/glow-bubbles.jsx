import { cn } from '@/lib/utils'

const TONE = {
  yellow: 'bg-[radial-gradient(circle_at_50%_45%,#FFE36E_0%,#FFD43B_45%,#FFD43B99_70%,transparent_72%)] text-[#1f1f1f]',
  coral: 'bg-[radial-gradient(circle_at_50%_45%,#FF8A78_0%,#FF6B5B_45%,#FF6B5B99_70%,transparent_72%)] text-[#1f1f1f]',
  ink: 'bg-[radial-gradient(circle_at_40%_35%,#4A4A4A_0%,#222_55%,#222_70%,transparent_72%)] text-white shadow-knob',
}

/* Be.run blurred value bubbles. items: [{ label, value, tone, size(px), x%, y% }]
   Sizes are proportional — pass what matters (e.g. advances vs declines). */
export function GlowBubbles({ items, className }) {
  return (
    <div className={cn('relative h-56 w-full', className)}>
      {items.map((b) => (
        <div
          key={b.label}
          className={cn('absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full text-center transition-transform hover:scale-[1.03]', TONE[b.tone])}
          style={{ width: b.size, height: b.size, left: `${b.x}%`, top: `${b.y}%` }}
          title={b.title}
        >
          {b.icon && <span className="mb-1.5 flex size-7 items-center justify-center rounded-full bg-card shadow-soft [&_svg]:size-4">{b.icon}</span>}
          <span className="text-base font-bold leading-none">{b.value}</span>
          <span className="mt-1 text-[11px] font-medium opacity-75">{b.label}</span>
        </div>
      ))}
    </div>
  )
}

/* Legend with little pill swatches (+ an optional icon per item) */
export function BubbleLegend({ items, className }) {
  const sw = { yellow: 'bg-primary', coral: 'bg-coral', ink: 'bg-hero ring-1 ring-white/20' }
  return (
    <ul className={cn('space-y-3 text-xs font-medium', className)}>
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-3">
          <span className={cn('h-2.5 w-7 rounded-full shadow-soft', sw[i.tone])} />
          {i.icon && <span className="flex size-6 items-center justify-center rounded-full bg-card shadow-soft [&_svg]:size-3.5">{i.icon}</span>}
          {i.label}
        </li>
      ))}
    </ul>
  )
}

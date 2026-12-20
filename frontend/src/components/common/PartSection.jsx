import { cn } from '@/lib/utils'

/* A light-tinted band that holds one Part of a step-by-step page (owner, 19 Dec 2026:
   "user can understand easily that this is Part 1, Part 2, Part 3").
   tone: blue | violet | amber — light shades of the chart colours, fine in light and dark. */
const TONES = {
  blue: { band: 'bg-chart-1/[0.11] border-chart-1/30', dot: 'bg-chart-1' },
  violet: { band: 'bg-chart-6/[0.09] border-chart-6/30', dot: 'bg-chart-6' },
  amber: { band: 'bg-chart-4/[0.09] border-chart-4/30', dot: 'bg-chart-4' },
}

/* actions: small buttons shown beside the title (owner, 20 Dec 2026: "Early reversal" in Part 2). */
export function PartSection({ n, title, sub, tone = 'blue', id, actions, className, children }) {
  const t = TONES[tone] || TONES.blue
  return (
    <section id={id} aria-label={`Part ${n} — ${title}`}
      className={cn('scroll-mt-20 space-y-3 rounded-[2rem] border p-2 sm:p-3 lg:space-y-4 lg:p-4', t.band, className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 pt-1">
        <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full text-base font-bold text-white', t.dot)}>{n}</span>
        <h2 className="text-lg font-semibold sm:text-xl">Part {n} · {title}</h2>
        {sub && <span className="text-sm text-muted-foreground">{sub}</span>}
        {actions && <div className="flex flex-wrap items-center gap-2 sm:ml-auto">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

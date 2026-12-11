import { cn } from '@/lib/utils'

/* Orange gradient CTA card with the pixel-square pattern ("Deploy your own model"). */
export function PromoCard({ title, description, action, className }) {
  return (
    <section className={cn('relative isolate flex flex-col justify-between overflow-hidden rounded-2xl bg-orange-card p-6 text-white shadow-lift', className)}>
      <div aria-hidden className="absolute bottom-6 right-6 -z-10 grid grid-cols-5 gap-0 opacity-70">
        {PIXELS.map((o, i) => <span key={i} className="size-7" style={{ background: o ? `rgb(255 220 200 / ${o})` : 'transparent' }} />)}
      </div>
      <div aria-hidden className="absolute -right-10 -top-10 -z-10 size-48 rounded-full bg-white/10 blur-2xl" />
      <div>
        <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
        {description && <p className="mt-1.5 max-w-[16rem] text-sm text-white/85">{description}</p>}
      </div>
      {action && <div className="mt-8">{action}</div>}
    </section>
  )
}
const PIXELS = [0, 0, 0, 0.35, 0, 0, 0, 0.5, 0.25, 0.6, 0, 0.3, 0.7, 0.45, 0.2, 0.4, 0.55, 0.25, 0.65, 0.35]

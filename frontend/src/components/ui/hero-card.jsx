import { cn } from '@/lib/utils'

/* The one dark (charcoal) card with a soft yellow glow. */
export function HeroCard({ eyebrow, title, children, caption, className, align = 'center' }) {
  return (
    <section className={cn('relative isolate overflow-hidden rounded-2xl bg-hero px-6 py-8 text-hero-foreground shadow-lift', className)}>
      <div aria-hidden className="absolute -right-16 -top-20 -z-10 size-64 animate-glow rounded-full bg-hero-glow/25 blur-3xl" />
      <div aria-hidden className="absolute -bottom-24 -left-10 -z-10 size-56 rounded-full bg-coral/15 blur-3xl" />
      <div className={cn('relative flex flex-col', align === 'center' ? 'mx-auto max-w-xl items-center text-center' : 'items-start')}>
        {eyebrow && <p className="mb-1.5 text-xs font-medium text-white/50">{eyebrow}</p>}
        {title && <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>}
        {children && <div className="mt-5 w-full">{children}</div>}
        {caption && <div className="mt-5 text-xs leading-relaxed text-white/60">{caption}</div>}
      </div>
    </section>
  )
}

/* Glowing pill on the dark card */
export function GlowPill({ children, icon, onClick, className }) {
  return (
    <button
      onClick={onClick}
      className={cn('group flex w-full max-w-md items-center justify-between gap-3 rounded-full border border-white/12 bg-white/5 px-5 py-3 text-sm font-medium text-white',
        'shadow-[0_0_36px_-10px_hsl(var(--hero-glow)/.7)] transition-all hover:border-primary/60 hover:bg-white/10', className)}
    >
      {children}
      {icon && <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground [&_svg]:size-4">{icon}</span>}
    </button>
  )
}

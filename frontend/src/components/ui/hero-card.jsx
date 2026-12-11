import { cn } from '@/lib/utils'

/* The one dark hero card: dotted particle waves, green glow, light streaks.
   Put a title, a glowing pill (children) and a caption inside. */
export function HeroCard({ eyebrow, title, children, caption, className }) {
  return (
    <section className={cn('relative isolate overflow-hidden rounded-2xl bg-hero px-6 py-10 text-hero-foreground shadow-lift sm:py-14', className)}>
      {/* particle waves (left + right corners) */}
      <div aria-hidden className="hero-dots absolute -left-24 -top-24 -z-10 size-80 rounded-full opacity-60 [mask-image:radial-gradient(circle,#000_30%,transparent_70%)]" />
      <div aria-hidden className="hero-dots absolute -bottom-28 -right-20 -z-10 size-96 rounded-full opacity-60 [mask-image:radial-gradient(circle,#000_30%,transparent_70%)]" />
      {/* green glow + streaks */}
      <div aria-hidden className="absolute left-1/2 top-1/2 -z-10 h-28 w-[60%] -translate-x-1/2 -translate-y-1/2 animate-glow rounded-full bg-hero-glow/30 blur-3xl" />
      <span aria-hidden className="absolute hidden sm:block left-[8%] top-[22%] h-1 w-24 rounded-full bg-hero-glow/80 blur-[1px]" />
      <span aria-hidden className="absolute hidden sm:block right-[10%] top-[30%] h-1 w-20 rounded-full bg-hero-glow/70 blur-[1px]" />
      <span aria-hidden className="absolute hidden sm:block bottom-[26%] left-[4%] h-1 w-16 rounded-full bg-hero-glow/60 blur-[1px]" />
      <span aria-hidden className="absolute hidden sm:block bottom-[18%] right-[6%] h-1 w-28 rounded-full bg-hero-glow/60 blur-[1px]" />

      <div className="relative mx-auto flex max-w-xl flex-col items-center text-center">
        {eyebrow && <p className="mb-2 text-xs font-medium text-white/50">{eyebrow}</p>}
        {title && <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>}
        {children && <div className="mt-6 w-full">{children}</div>}
        {caption && <div className="mt-6 text-xs leading-relaxed text-white/70">{caption}</div>}
      </div>
    </section>
  )
}

/* Glowing pill inside the hero ("Browse model catalog  ⟳") */
export function GlowPill({ children, icon, onClick, className }) {
  return (
    <button
      onClick={onClick}
      className={cn('group mx-auto flex w-full max-w-md items-center justify-between rounded-full border border-white/15 px-5 py-3 text-sm font-medium text-white',
        'bg-[radial-gradient(60%_140%_at_50%_50%,hsl(var(--hero-glow)/.35),transparent_70%),linear-gradient(#ffffff0d,#ffffff05)]',
        'shadow-[0_0_40px_-8px_hsl(var(--hero-glow)/.6)] transition-all hover:border-white/30 hover:shadow-[0_0_50px_-6px_hsl(var(--hero-glow)/.8)]', className)}
    >
      {children}
      {icon && <span className="text-white/70 transition-transform group-hover:rotate-90 [&_svg]:size-4">{icon}</span>}
    </button>
  )
}

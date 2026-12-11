/* Dark charcoal brand panel with glow bubbles (login page, desktop).
   Reusable anywhere a branded side panel is needed. */
export function BrandPanel({
  eyebrow = 'Team trading desk',
  title = 'One desk for the whole team.',
  text = 'Trade journal, strategy, live scanners, option chain and analysis — powered by real market data.',
  features = ['Live Zerodha data', 'Real-time scanners', 'Option chain & OI', 'Admin oversight'],
}) {
  return (
      <aside className="relative isolate m-3 hidden 2xl:m-4 overflow-hidden rounded-3xl bg-hero p-10 text-hero-foreground shadow-lift lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="absolute right-[5%] top-[20%] -z-10 size-64 rounded-full bg-[radial-gradient(circle_at_50%_45%,#FFE36E_0%,#FFD43B_45%,#FFD43B80_70%,transparent_72%)] opacity-90" />
        <div aria-hidden className="absolute right-[24%] top-[46%] -z-10 size-40 rounded-full bg-[radial-gradient(circle_at_50%_45%,#FF8A78_0%,#FF6B5B_45%,#FF6B5B80_70%,transparent_72%)] opacity-90" />
        <div aria-hidden className="absolute right-[20%] top-[12%] -z-10 size-24 rounded-full bg-[radial-gradient(circle_at_40%_35%,#555_0%,#2a2a2a_60%,transparent_72%)] shadow-knob" />
        <div aria-hidden className="absolute -left-20 bottom-0 -z-10 size-72 animate-glow rounded-full bg-hero-glow/15 blur-3xl" />

        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15">
            <img src="/namam.svg" alt="Sri Venkateshwara Namam" className="size-7" />
          </span>
          <span className="text-lg font-extrabold tracking-tight">Garuda<span className="text-coral">.pro</span></span>
        </div>

        <div className="max-w-md 2xl:max-w-lg">
          <p className="text-xs font-medium text-white/50">{eyebrow}</p>
          <h1 className="mt-2 text-4xl font-semibold leading-tight tracking-tight 2xl:text-5xl">{title}</h1>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            {text}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {features.map((f) => (
              <span key={f} className="rounded-full bg-hero-muted px-3 py-1.5 text-xs font-medium text-white/85 shadow-knob">{f}</span>
            ))}
          </div>
        </div>
        <p className="text-xs text-white/40">© {new Date().getFullYear()} Garuda Pro · private team platform</p>
      </aside>
  )
}

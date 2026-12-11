import { cn } from '@/lib/utils'

/* Sand (taupe) feature card — the Be.run "Your Workout Results" card.
   Put GlowBubbles or anything visual in `children`. */
export function PromoCard({ title, description, action, icon, children, className }) {
  return (
    <section className={cn('relative isolate flex flex-col overflow-hidden rounded-2xl bg-sand-card p-6 text-sand-foreground', className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="max-w-[14rem] text-lg font-semibold leading-snug tracking-tight">{title}</h3>
          {description && <p className="mt-1 max-w-[18rem] text-sm opacity-70">{description}</p>}
        </div>
        {icon && <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-hero text-primary [&_svg]:size-4">{icon}</span>}
      </div>
      {children && <div className="relative mt-4 flex-1">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </section>
  )
}

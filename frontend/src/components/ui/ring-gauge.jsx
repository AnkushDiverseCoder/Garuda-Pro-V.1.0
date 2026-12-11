import { cn } from '@/lib/utils'

/* Be.run "Steps for Today" gauge: a 270° ring, coral arc for progress,
   centre label + value, optional little tag chip (current reading). */
export function RingGauge({ value = 0, max = 100, label, display, tag, tone = 'coral', size = 132, className }) {
  const r = 52, c = 2 * Math.PI * r, arc = c * 0.75
  const pct = Math.max(0, Math.min(1, value / max))
  const stroke = { coral: 'url(#rg-coral)', yellow: 'url(#rg-yellow)' }[tone]
  return (
    <div className={cn('relative inline-flex', className)} style={{ width: size, height: size }} role="meter" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} aria-label={label}>
      <svg viewBox="0 0 120 120" className="size-full rotate-[135deg]">
        <defs>
          <linearGradient id="rg-coral" x1="0" x2="1"><stop offset="0" stopColor="#F4574A" /><stop offset="1" stopColor="#FF9A80" /></linearGradient>
          <linearGradient id="rg-yellow" x1="0" x2="1"><stop offset="0" stopColor="#FFC928" /><stop offset="1" stopColor="#FFE58A" /></linearGradient>
        </defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="hsl(var(--border))" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${arc} ${c}`} />
        <circle cx="60" cy="60" r={r} fill="none" stroke={stroke} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${arc * pct} ${c}`} className="transition-[stroke-dasharray] duration-700" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {label && <span className="text-xs text-muted-foreground">{label}</span>}
        <span className="text-2xl font-bold tracking-tight">{display ?? value}</span>
      </div>
      {tag && <span className="absolute -right-2 top-2 rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-semibold shadow-soft">{tag}</span>}
    </div>
  )
}

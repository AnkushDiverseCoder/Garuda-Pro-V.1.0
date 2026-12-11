import { MoonStar, Sunrise, Sunset } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui'
import { useMarketSession, usePanchang } from '@/hooks/useMarket'

const Pill = ({ icon, label, value }) => (
  <div className="rounded-2xl bg-hero-muted px-3 py-2.5 shadow-knob">
    <p className="flex items-center gap-1 text-[10px] font-medium text-white/50 [&_svg]:size-3">{icon}{label}</p>
    <p className="mt-0.5 truncate text-xs font-semibold text-white">{value}</p>
  </div>
)

/* Dark card: NSE session status + IST clock + session bar (+ Panchang tiles). */
export function MarketSession({ showPanchang = true, className }) {
  const { data: st } = useMarketSession()
  const { data: p } = usePanchang()
  const pct = Math.round(Math.min(1, Math.max(0, st.frac)) * 100)
  const time = st.now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false })
  const date = st.now.toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: '2-digit', month: 'short' })
  const live = st.state === 'open' || st.state === 'fno' || st.state === 'cas'

  return (
    <Card tone="dark" className={cn('relative isolate overflow-hidden p-6', className)}>
      <div aria-hidden className="absolute -right-16 -top-16 -z-10 size-56 animate-glow rounded-full bg-hero-glow/20 blur-3xl" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Market Session</h3>
          <p className="mt-1 text-xs text-white/50">IST · <b className="text-white">{time}</b> · {date}</p>
        </div>
        <span className={cn('flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold', live ? 'bg-primary text-primary-foreground' : 'bg-hero-muted text-white/80')}>
          <span className={cn('size-1.5 rounded-full', live ? 'animate-pulse bg-primary-foreground' : 'bg-white/50')} />{st.label}
        </span>
      </div>

      <p className="mt-5 text-2xl font-semibold tracking-tight">{st.sub}</p>
      <div className="mt-3 flex items-center gap-3">
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-hero-muted"><div className="h-full rounded-full bg-yellow-bar" style={{ width: `${pct}%` }} /></div>
        <span className="text-xs font-semibold text-white/70">{pct}%</span>
      </div>
      <p className="mt-1.5 text-[11px] text-white/40">Cash 9:15–3:30 · F&amp;O to 3:40 IST</p>

      {showPanchang && (
        <>
          <div className="mt-5 flex items-center gap-2 text-xs font-semibold text-primary"><MoonStar className="size-4" />Panchang · {p.city}</div>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Pill label="Tithi" value={p.tithi} />
            <Pill label="Nakshatra" value={p.nakshatra} />
            <Pill label="Rahu Kaal" value={p.rahuKaal} />
            <Pill icon={<Sunrise />} label="Sunrise" value={p.sunrise} />
            <Pill icon={<Sunset />} label="Sunset" value={p.sunset} />
            <Pill label="Festival" value={p.festival || '—'} />
          </div>
        </>
      )}
    </Card>
  )
}

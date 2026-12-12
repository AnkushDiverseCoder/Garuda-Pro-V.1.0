import { Link } from 'react-router-dom'
import { ArrowUpRight, CalendarClock, Clock3, MoonStar, Star } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MoonPhase } from '@/components/common'
import { usePanchangBrief } from '@/hooks/usePanchang'

const TITHIS = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima', 'Amavasya']
const no = (t) => (t?.name === 'Amavasya' ? 30 : t?.paksha === 'Shukla' ? TITHIS.indexOf(t.name) + 1 : TITHIS.indexOf(t?.name) + 16)

/* Dashboard strip (owner plan D): today's tithi + nakshatra, Rahu Kaal,
   festivals, any Panchak / Amavasya / Trayodashi running now, and the next
   one — on real data for the city chosen on the Panchang page. */
export function PanchangStrip({ className }) {
  const { data: b } = usePanchangBrief()
  if (!b || b.error) return null
  const run = b.now?.[0]
  return (
    <section className={cn('flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border border-border/60 bg-sand-soft/70 px-4 py-3 shadow-soft sm:px-5', className)}>
      <div className="flex items-center gap-3">
        <MoonPhase no={no(b.tithi)} size={34} />
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Panchang · {b.place}</p>
          <p className="font-bold">{b.tithi.name} <span className="font-normal text-muted-foreground">· {b.paksha} · {b.masa}</span></p>
        </div>
      </div>
      <span className="flex items-center gap-1.5 text-sm"><Star className="size-4 text-muted-foreground" />{b.nakshatra.name}</span>
      {b.rahu_kaal && <span className="flex items-center gap-1.5 text-sm"><Clock3 className="size-4 text-muted-foreground" />Rahu Kaal <b className="tabular-nums">{b.rahu_kaal}</b></span>}
      {b.festivals?.map((f) => <span key={f} className="rounded-full bg-primary px-3 py-1 text-xs font-bold">{f}</span>)}
      {run ? (
        <span className="flex items-center gap-1.5 rounded-full bg-coral px-3 py-1 text-xs font-bold text-white"><MoonStar className="size-3.5" />{run.label} running · {run.remaining} left</span>
      ) : b.next && (
        <span className="flex items-center gap-1.5 text-sm"><CalendarClock className="size-4 text-muted-foreground" />Next: <b>{b.next.label}</b> in {b.next.starts_in}</span>
      )}
      <Link to="/app/panchang" className="ml-auto flex items-center gap-1 text-xs font-semibold underline decoration-primary decoration-2 underline-offset-4">Open Panchang<ArrowUpRight className="size-3.5" /></Link>
    </section>
  )
}

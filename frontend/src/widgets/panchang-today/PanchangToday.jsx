import { Clock3, MoonStar, Sparkles, Star, Sunrise, Sunset } from 'lucide-react'
import { cn } from '@/lib/utils'
import { MoonPhase } from '@/components/common'

const TITHIS = ['Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami', 'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami', 'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima', 'Amavasya']
export const tithiNo = (t) => {
  if (!t) return 1
  const i = TITHIS.indexOf(t.name)
  return t.name === 'Amavasya' ? 30 : t.paksha === 'Shukla' ? i + 1 : i + 16
}
const mins = (hm) => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + m }
const span = (s) => { const p = String(s || '').split(/\s*[–-]\s*/); return p.length === 2 ? [mins(p[0]), mins(p[1])] : null }
const MKT = [9 * 60 + 15, 15 * 60 + 30]

/* Sunrise = morning light (golden dawn), sunset = evening sky (orange dusk into violet). */
const SKY = {
  Sunrise: 'bg-gradient-to-br from-primary-soft via-primary-soft to-coral-soft/50',
  Sunset: 'bg-gradient-to-br from-coral-soft via-coral-soft/70 to-[hsl(var(--pulse-violet)/0.22)]',
}
const SUN = { Sunrise: '[&_svg]:text-[hsl(var(--primary))] [&_svg]:drop-shadow-sm', Sunset: '[&_svg]:text-coral' }

/* Sunrise → sunset bar with the day's periods and the market session. */
function DayLine({ d }) {
  const a = mins(d.sunrise), b = mins(d.sunset)
  if (!a || !b) return null
  const x = (m) => `${Math.max(0, Math.min(100, ((m - a) / (b - a)) * 100))}%`
  const w = ([s, e]) => `${Math.max(0, ((Math.min(e, b) - Math.max(s, a)) / (b - a)) * 100)}%`
  const parts = [
    ['Rahu Kaal', d.rahu_kaal, 'bg-coral', 'avoid new work', 'bg-coral-soft border-l-coral'],
    ['Yamaganda', d.yamaganda, 'bg-coral/55', 'avoid', 'bg-coral-soft/60 border-l-coral/55'],
    ['Gulika Kaal', d.gulika, 'bg-sand', 'avoid', 'bg-sand-soft border-l-sand'],
    ['Abhijit Muhurat', d.abhijit, 'bg-primary', 'good time', 'bg-primary-soft border-l-primary'],
  ].map(([k, v, c, n, t]) => ({ k, v, c, n, t, s: span(v) })).filter((p) => p.s)
  const inMarket = (s) => s && s[0] < MKT[1] && s[1] > MKT[0]
  return (
    <div>
      <div className="relative h-12 rounded-xl bg-gradient-to-r from-warning-soft via-sand-soft/70 to-coral-soft/70">
        <div className="absolute inset-y-0 rounded-xl border-2 border-dashed border-ink/50 bg-card/60" style={{ left: x(MKT[0]), width: w(MKT) }}>
          <span className="absolute -top-5 left-0 whitespace-nowrap text-[10px] font-semibold">Market 9:15–3:30</span>
        </div>
        {parts.map((p) => (
          <div key={p.k} title={`${p.k} ${p.v}`} className={cn('absolute top-2 bottom-2 rounded-md', p.c)} style={{ left: x(p.s[0]), width: w(p.s) }} />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted-foreground"><span>Sunrise {d.sunrise}</span><span>Sunset {d.sunset}</span></div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {parts.map((p) => (
          <div key={p.k} className={cn('flex items-center gap-2.5 rounded-xl border-l-4 px-3 py-2 text-sm', p.t)}>
            <span className="min-w-0 flex-1"><b>{p.k}</b> <span className="text-muted-foreground">· {p.n}</span></span>
            <span className="font-semibold tabular-nums">{p.v}</span>
            {inMarket(p.s) && <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold text-ink-foreground">in market</span>}
          </div>
        ))}
        {d.brahma_muhurat && (
          <div className="flex items-center gap-2.5 rounded-xl border-l-4 border-l-primary/50 bg-primary-soft/50 px-3 py-2 text-sm">
            <span className="min-w-0 flex-1"><b>Brahma Muhurat</b> <span className="text-muted-foreground">· before sunrise</span></span>
            <span className="font-semibold tabular-nums">{d.brahma_muhurat}</span>
          </div>
        )}
      </div>
    </div>
  )
}

/* Panchang for one day: dark hero (tithi with the Moon, paksha, maasa,
   samvat, festivals), the five elements with end times, and the day's
   periods against market hours. `day` = /api/panchang/today. */
export function PanchangToday({ day: d, isToday = true, className }) {
  if (!d) return null
  const no = tithiNo(d.tithi)
  const date = new Date(`${d.date}T00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const els = [
    [<Sparkles key="t" />, 'Tithi', `${d.tithi.name}${d.tithi.ekadashi_name ? ` · ${d.tithi.ekadashi_name}` : ''}`, `ends ${d.tithi.ends}`],
    [<Star key="n" />, 'Nakshatra', d.nakshatra.name, `ends ${d.nakshatra.ends}`],
    [<Sparkles key="y" />, 'Yoga', d.yoga.name, `ends ${d.yoga.ends}`],
    [<Sparkles key="k" />, 'Karana', d.karana.name, 'at sunrise'],
    [<Sunrise key="sr" />, 'Sunrise', d.sunrise, d.place],
    [<Sunset key="ss" />, 'Sunset', d.sunset, d.place],
  ]
  return (
    <div className={cn('grid gap-4 lg:grid-cols-12 lg:gap-5', className)}>
      <section className="relative overflow-hidden rounded-2xl bg-hero p-5 text-hero-foreground shadow-lift sm:p-6 lg:col-span-5 2xl:col-span-4">
        <div aria-hidden className="absolute -right-16 -top-16 size-56 rounded-full bg-hero-glow/15 blur-3xl" />
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary"><MoonStar className="size-4" />{isToday ? 'Today' : 'Panchang'} · {d.place}</p>
        <p className="mt-1 text-sm opacity-80">{date}</p>
        <div className="mt-4 flex items-center gap-4">
          <MoonPhase no={no} size={72} title={`${d.tithi.paksha} ${d.tithi.name}`} />
          <div className="min-w-0">
            <p className="text-3xl font-bold tracking-tight">{d.tithi.name}</p>
            <p className="text-sm opacity-80">{d.paksha} Paksha · {d.masa} (amanta)</p>
            <p className="text-xs opacity-60">{d.weekday} · {d.samvata}</p>
          </div>
        </div>
        {d.festivals?.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {d.festivals.map((f) => <span key={f} className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">{f}</span>)}
          </div>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2">
          {els.slice(0, 4).map(([icon, k, v, n]) => (
            <div key={k} className="min-w-0 rounded-xl bg-white/10 px-3 py-2">
              <p className="flex items-center gap-1.5 text-[11px] opacity-80 [&_svg]:size-3.5 [&_svg]:text-primary">{icon}{k}</p>
              <p className="truncate font-bold">{v}</p>
              <p className="truncate text-[11px] opacity-70">{n}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="rounded-2xl border border-border/60 bg-card p-4 shadow-soft sm:p-5 lg:col-span-7 2xl:col-span-8">
        <h3 className="mb-6 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"><Clock3 className="size-4" />The day's timings</h3>
        <DayLine d={d} />
        <div className="mt-4 grid grid-cols-2 gap-2">
          {els.slice(4).map(([icon, k, v, n]) => (
            <div key={k} className={cn('min-w-0 rounded-xl px-3 py-2', SKY[k])}>
              <p className={cn('flex items-center gap-1.5 text-[11px] text-muted-foreground [&_svg]:size-3.5', SUN[k])}>{icon}{k}</p>
              <p className="truncate font-semibold">{v}</p>
              <p className="truncate text-[11px] text-muted-foreground">{n}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

import { useEffect, useState } from 'react'
import {
  ArrowDownRight, ArrowUpRight, BellPlus, CalendarDays, Info, LineChart, MoonStar, MoreHorizontal, Radar,
  Sparkles, Sunrise, Sunset, TrendingDown, TrendingUp,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { inr, marketStatus, sign } from '@/lib/market'
import { quoteOfTheDay } from '@/lib/motivation'
import { BREADTH, GAINERS, INDICES, LOSERS, PANCHANG, PCR, VIX, computeTrend } from '@/data/dummy'
import {
  Badge, BubbleLegend, Button, Card, CardHeader, CardTitle, DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuTrigger, GlowBubbles, PromoCard, RingGauge, SegmentedProgress, Slider, Tabs, TabsContent, TabsList,
  TabsTrigger, Tooltip,
} from '@/components/ui'

/* Overview — the owner's chosen widgets (market cards, movers, daily strips)
   in the Be.run layout, on DUMMY data. Live data is wired in later. */
export default function Dashboard() {
  const nifty = INDICES[0]
  const trend = computeTrend(BREADTH, nifty.pct, PCR.value)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Badge variant="butter"><Sparkles />Dummy data — design preview</Badge>
      </div>

      {/* index strip */}
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 xl:grid-cols-6">
        {INDICES.map((i) => <IndexTile key={i.nm} {...i} />)}
      </div>

      {/* pulse + session */}
      <div className="grid gap-5 lg:grid-cols-12">
        <MarketPulse className="lg:col-span-7" />
        <SessionCard className="lg:col-span-5" />
      </div>

      {/* trend + pcr | movers */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="grid gap-5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
          <TrendCard trend={trend} />
          <PcrCard />
        </div>
        <MoversCard className="lg:col-span-7" />
      </div>

      <MotivationCard />
    </div>
  )
}

/* ---------------- pieces ---------------- */

function IndexTile({ nm, px, ch, pct }) {
  const up = ch >= 0
  return (
    <Card className="min-w-[170px] snap-start p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{nm}</span>
        <span className={cn('flex size-6 items-center justify-center rounded-full', up ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
          {up ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
        </span>
      </div>
      <p className="mt-2 text-xl font-bold tracking-tight">{inr(px)}</p>
      <p className={cn('text-xs font-semibold', up ? 'text-success' : 'text-danger')}>{sign(ch)}{inr(ch)} · {sign(pct)}{pct.toFixed(2)}%</p>
    </Card>
  )
}

function MarketPulse({ className }) {
  const { adv, dec } = BREADTH
  const big = 190, scale = (n) => Math.round(90 + (n / Math.max(adv, dec)) * (big - 90))
  const items = [
    { label: 'Advances', value: adv, tone: 'yellow', size: scale(adv), x: 66, y: 44 },
    { label: 'Declines', value: dec, tone: 'coral', size: scale(dec), x: 38, y: 68 },
    { label: 'India VIX', value: VIX.value.toFixed(2), tone: 'ink', size: 86, x: 36, y: 22 },
  ]
  return (
    <PromoCard className={className} title="Market Pulse for Today" description={BREADTH.universe} icon={<CalendarDays />}>
      <div className="flex h-full flex-col-reverse gap-4 sm:flex-row sm:items-end">
        <BubbleLegend className="shrink-0 sm:pb-4" items={[
          { label: 'Advancing stocks', tone: 'yellow' }, { label: 'Declining stocks', tone: 'coral' }, { label: 'India VIX', tone: 'ink' },
        ]} />
        <GlowBubbles className="h-60 w-full flex-none sm:flex-1" items={items} />
      </div>
    </PromoCard>
  )
}

function SessionCard({ className }) {
  const [st, setSt] = useState(() => marketStatus())
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const id = setInterval(() => { setNow(new Date()); setSt(marketStatus()) }, 1000)
    return () => clearInterval(id)
  }, [])
  const pct = Math.round(Math.min(1, Math.max(0, st.frac)) * 100)
  const time = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false })
  const date = now.toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: '2-digit', month: 'short' })
  const live = st.state === 'open' || st.state === 'fno' || st.state === 'cas'
  const p = PANCHANG
  const Pill = ({ icon, label, value }) => (
    <div className="rounded-2xl bg-hero-muted px-3 py-2.5 shadow-knob">
      <p className="flex items-center gap-1 text-[10px] font-medium text-white/50 [&_svg]:size-3">{icon}{label}</p>
      <p className="mt-0.5 truncate text-xs font-semibold text-white">{value}</p>
    </div>
  )
  return (
    <Card tone="dark" className={cn('relative isolate overflow-hidden p-6', className)}>
      <div aria-hidden className="absolute -right-16 -top-16 -z-10 size-56 animate-glow rounded-full bg-hero-glow/20 blur-3xl" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Market Session</h3>
          <p className="mt-1 text-xs text-white/50">IST · <b className="text-white">{time}</b> · {date}</p>
        </div>
        <span className={cn('flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold', live ? 'bg-primary text-primary-foreground' : 'bg-hero-muted text-white/80')}>
          <span className={cn('size-1.5 rounded-full', live ? 'animate-pulse bg-primary-foreground' : 'bg-white/50')} />{st.label}
        </span>
      </div>

      <p className="mt-5 text-2xl font-semibold tracking-tight">{st.sub}</p>
      <div className="mt-3 flex items-center gap-3">
        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-hero-muted"><div className="h-full rounded-full bg-yellow-bar" style={{ width: `${pct}%` }} /></div>
        <span className="text-xs font-semibold text-white/70">{pct}%</span>
      </div>
      <p className="mt-1.5 text-[11px] text-white/40">Cash 9:15–3:30 · F&amp;O to 3:40 IST</p>

      <div className="mt-5 flex items-center gap-2 text-xs font-semibold text-primary"><MoonStar className="size-4" />Panchang · {p.city}</div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Pill label="Tithi" value={p.tithi} />
        <Pill label="Nakshatra" value={p.nakshatra} />
        <Pill label="Rahu Kaal" value={p.rahuKaal} />
        <Pill icon={<Sunrise />} label="Sunrise" value={p.sunrise} />
        <Pill icon={<Sunset />} label="Sunset" value={p.sunset} />
        <Pill label="Festival" value={p.festival || '—'} />
      </div>
    </Card>
  )
}

function TrendCard({ trend }) {
  return (
    <Card className="flex items-center justify-between gap-4 p-6">
      <div className="min-w-0">
        <h3 className="text-lg font-semibold">Market Trend</h3>
        <p className="mt-1 text-xs text-muted-foreground">Breadth + NIFTY move + PCR</p>
        <Badge variant={trend.score >= 58 ? 'yellow' : trend.score <= 42 ? 'coral' : 'sand'} className="mt-4">{trend.label}</Badge>
        <Tooltip content={`How this is computed:\n${trend.parts.join('\n')}\nStarts at 50 (neutral).`}>
          <button className="mt-4 flex items-center gap-2 text-sm font-semibold">
            How it's computed <span className="flex size-7 items-center justify-center rounded-full bg-hero text-primary"><Info className="size-3.5" /></span>
          </button>
        </Tooltip>
      </div>
      <RingGauge value={trend.score} max={100} label="Score" tag={`${trend.score}/100`} />
    </Card>
  )
}

function PcrCard() {
  const lo = 0.5, hi = 1.8
  const mood = PCR.value >= 1.2 ? 'Bullish' : PCR.value < 0.9 ? 'Bearish' : 'Neutral'
  return (
    <Card className="p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">PCR — Put/Call Ratio</h3>
          <p className="mt-1 text-xs text-muted-foreground">NIFTY · expiry {PCR.expiry}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold">{PCR.value.toFixed(2)}</p>
          <p className="text-xs text-muted-foreground">{mood}</p>
        </div>
      </div>
      <Slider className="mt-3" disabled value={[PCR.value]} min={lo} max={hi} step={0.01} format={(v) => `PCR ${v.toFixed(2)}`} />
      <div className="mt-2 flex justify-between text-xs font-semibold"><span>{lo} Bearish</span><span>Bullish {hi}</span></div>
    </Card>
  )
}

function MoverRow({ r, up }) {
  const seg = Math.max(1, Math.round(Math.abs(r.pct) * 2))
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-muted px-3 py-2.5 sm:px-4">
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-full text-[11px] font-bold', up ? 'bg-sand-soft' : 'bg-coral-soft text-coral')}>
        {r.sym.slice(0, 2)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{r.sym}</p>
        <p className="text-xs text-muted-foreground">LTP ₹{inr(r.ltp)}</p>
      </div>
      <div className="hidden items-center gap-3 sm:flex">
        <span className="text-xs text-muted-foreground">Change:</span>
        <SegmentedProgress value={Math.min(seg, 10)} max={10} tone={up ? 'green' : 'coral'} label={`${r.sym} move`} />
      </div>
      <span className={cn('flex w-[4.5rem] items-center justify-end gap-0.5 text-sm font-bold', up ? 'text-success' : 'text-danger')}>
        {up ? <ArrowUpRight className="size-4" /> : <ArrowDownRight className="size-4" />}{sign(r.pct)}{r.pct.toFixed(2)}%
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`${r.sym} actions`}><MoreHorizontal /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-44">
          <DropdownMenuItem><LineChart />Open chart</DropdownMenuItem>
          <DropdownMenuItem><Radar />Run a scan</DropdownMenuItem>
          <DropdownMenuItem><BellPlus />Set alert</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

function MoversCard({ className }) {
  return (
    <Card className={className}>
      <Tabs defaultValue="gainers">
        <CardHeader className="flex-wrap items-center">
          <CardTitle>Top Movers</CardTitle>
          <TabsList>
            <TabsTrigger value="gainers">Gainers</TabsTrigger>
            <TabsTrigger value="losers">Losers</TabsTrigger>
          </TabsList>
        </CardHeader>
        <div className="px-6 pb-6">
          <TabsContent value="gainers" className="mt-0 space-y-2.5">{GAINERS.map((r) => <MoverRow key={r.sym} r={r} up />)}</TabsContent>
          <TabsContent value="losers" className="mt-0 space-y-2.5">{LOSERS.map((r) => <MoverRow key={r.sym} r={r} />)}</TabsContent>
          <p className="mt-3 text-center text-xs text-muted-foreground">Nifty 100 universe · top 5</p>
        </div>
      </Tabs>
    </Card>
  )
}

function MotivationCard() {
  const q = quoteOfTheDay()
  return (
    <Card className="flex flex-col overflow-hidden sm:flex-row">
      <div className="flex shrink-0 items-center justify-center bg-[#f3e7d3] sm:w-72">
        <img src="/motivation-band.webp" alt="CAN'T becomes CAN" className="h-36 w-auto max-w-full object-contain" />
      </div>
      <div className="flex flex-1 flex-col justify-center p-6">
        <Badge variant="sand" shape="tag" className="self-start"><Sparkles />Today's motivation</Badge>
        <p className="mt-3 text-lg font-semibold leading-snug">{q.text}</p>
        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>A new line every morning · {q.index} of {q.total}</span>
          <Button variant="ink" size="sm">Share <ArrowUpRight /></Button>
        </div>
      </div>
    </Card>
  )
}

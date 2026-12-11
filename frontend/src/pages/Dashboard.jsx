import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, ChevronRight, Clock3, Gauge, MoonStar,
  RefreshCw, Scale, Sparkles, Sunrise, Sunset, TrendingDown, TrendingUp,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { inr, marketStatus, sign } from '@/lib/market'
import { quoteOfTheDay } from '@/lib/motivation'
import { BREADTH, GAINERS, INDICES, LOSERS, PANCHANG, PCR, VIX, computeTrend } from '@/data/dummy'
import {
  Badge, Button, Card, CardContent, CardHeader, CardTitle, GlowPill, HeroCard, PromoCard, StatCard, ThinBar, Tooltip,
} from '@/components/ui'

/* Overview — phase 1 = the old dashboard's Market cards, Movers and Daily strips,
   rebuilt in the new design on DUMMY data. Live data is wired in later. */
export default function Dashboard() {
  const nav = useNavigate()
  const nifty = INDICES[0]
  const trend = computeTrend(BREADTH, nifty.pct, PCR.value)
  const advPct = Math.round((BREADTH.adv / (BREADTH.adv + BREADTH.dec + BREADTH.unch)) * 100)

  return (
    <div className="space-y-5">
      {/* heading */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">Your trading desk at a glance.</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Badge variant="warning"><Sparkles />Dummy data — design preview</Badge>
          <IstClock />
        </div>
      </div>

      {/* hero + market status */}
      <div className="grid gap-5 lg:grid-cols-3">
        <HeroCard
          className="lg:col-span-2"
          eyebrow="Welcome to Garuda Pro"
          title="One desk for the whole team"
          caption={<>Scanners, option chain, analysis and your journal — from <span className="text-violet">our scanners</span> or <span className="text-violet">your own journal</span></>}
        >
          <GlowPill icon={<RefreshCw />} onClick={() => nav('/app/scanner')}>Open the scanners</GlowPill>
        </HeroCard>
        <MarketStatusCard />
      </div>

      <PanchangStrip />

      {/* index ticker strip */}
      <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-1 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 xl:grid-cols-6">
        {INDICES.map((i) => <IndexTile key={i.nm} {...i} />)}
      </div>

      {/* market cards */}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="India VIX" value={VIX.value.toFixed(2)} icon={<Activity />} tone="green"
          hint={<span><Change v={VIX.ch} pct={VIX.pct} /> · 52w {VIX.low52}–{VIX.high52}</span>}
          progress={((VIX.value - VIX.low52) / (VIX.high52 - VIX.low52)) * 100} />
        <StatCard title="PCR — Put/Call Ratio" value={PCR.value.toFixed(2)} icon={<Scale />} tone="green"
          action={PCR.value >= 1.2 ? 'Bullish' : PCR.value < 0.9 ? 'Bearish' : 'Neutral'}
          hint={`NIFTY · expiry ${PCR.expiry} · ${PCR.strikes} strikes`}
          progress={Math.min(100, (PCR.value / 2) * 100)} />
        <StatCard title="Market Breadth" value={BREADTH.adv} of={BREADTH.dec} icon={<BarChart3 />} tone="green"
          hint={`Advances / Declines · ${BREADTH.universe}`} progress={advPct} />
        <Tooltip content={`How this is computed:\n${trend.parts.join('\n')}\nStarts at 50 (neutral).`}>
          <div>
            <StatCard title="Market Trend" value={trend.score} unit="/100" icon={<Gauge />} tone="orange"
              action={trend.label} hint="Breadth + NIFTY move + PCR" progress={trend.score} />
          </div>
        </Tooltip>
      </div>

      {/* movers + motivation */}
      <div className="grid gap-5 lg:grid-cols-3">
        <MoversCard title="Top Gainers" dot="green" rows={GAINERS} up />
        <MoversCard title="Top Losers" dot="orange" rows={LOSERS} />
        <MotivationCard />
      </div>
    </div>
  )
}

/* ---------------- pieces ---------------- */

function IstClock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id) }, [])
  const time = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false })
  const date = now.toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })
  return <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Clock3 className="size-3.5" />IST · <b className="text-foreground">{time}</b> · {date}</p>
}

function MarketStatusCard() {
  const [st, setSt] = useState(() => marketStatus())
  useEffect(() => { const id = setInterval(() => setSt(marketStatus()), 20000); return () => clearInterval(id) }, [])
  const pct = Math.round(Math.min(1, Math.max(0, st.frac)) * 100)
  return (
    <PromoCard
      title={st.label}
      description={st.sub}
      action={
        <div className="space-y-2">
          <div className="h-2 overflow-hidden rounded-full bg-white/25"><div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} /></div>
          <p className="text-xs text-white/80">Cash 9:15–3:30 · F&amp;O to 3:40 IST · session {pct}% done</p>
        </div>
      }
    />
  )
}

function PanchangStrip() {
  const p = PANCHANG
  const Item = ({ icon, label, value, tone }) => (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground [&_svg]:size-3.5">
      {icon}{label} <b className={cn('font-semibold text-foreground', tone)}>{value}</b>
    </span>
  )
  return (
    <button className="flex w-full flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-peach/25 bg-peach-soft/50 px-4 py-3 text-left transition-colors hover:bg-peach-soft/80">
      <span className="flex items-center gap-1.5 text-sm font-bold text-peach"><MoonStar className="size-4" />Panchang · {p.city}</span>
      <Item label="Tithi" value={p.tithi} tone="text-peach" />
      <Item label="Nakshatra" value={p.nakshatra} />
      <Item icon={<Sunrise />} value={p.sunrise} tone="text-success" />
      <Item icon={<Sunset />} value={p.sunset} tone="text-danger" />
      <Item label="Rahu Kaal" value={p.rahuKaal} tone="text-danger" />
      <span className="ml-auto flex items-center text-xs font-semibold text-primary">View full <ChevronRight className="size-4" /></span>
    </button>
  )
}

function Change({ v, pct }) {
  const up = v >= 0
  return (
    <span className={cn('inline-flex items-center gap-0.5 font-semibold', up ? 'text-success' : 'text-danger')}>
      {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {sign(v)}{inr(v)} ({sign(pct)}{pct.toFixed(2)}%)
    </span>
  )
}

function IndexTile({ nm, px, ch, pct }) {
  const up = ch >= 0
  return (
    <Card className="min-w-[180px] snap-start p-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{nm}</span>
        <Badge variant={up ? 'success' : 'danger'} className="px-1.5">{up ? <TrendingUp /> : <TrendingDown />}{sign(pct)}{pct.toFixed(2)}%</Badge>
      </div>
      <p className="mt-2 text-xl font-bold tracking-tight">{inr(px)}</p>
      <p className={cn('text-xs font-semibold', up ? 'text-success' : 'text-danger')}>{sign(ch)}{inr(ch)}</p>
    </Card>
  )
}

function MoversCard({ title, dot, rows, up = false }) {
  const max = Math.max(...rows.map((r) => Math.abs(r.pct)))
  return (
    <Card>
      <CardHeader>
        <CardTitle dot={dot}>{title}</CardTitle>
        <Badge variant="muted">Nifty 100</Badge>
      </CardHeader>
      <CardContent className="space-y-1">
        {rows.map((r, i) => (
          <div key={r.sym} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted/60">
            <span className="w-4 text-xs font-semibold text-muted-foreground">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-bold">{r.sym}</span>
                <span className={cn('text-sm font-bold', up ? 'text-success' : 'text-danger')}>{sign(r.pct)}{r.pct.toFixed(2)}%</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <ThinBar value={(Math.abs(r.pct) / max) * 100} tone={up ? 'green' : 'red'} />
                <span className="shrink-0 text-[11px] text-muted-foreground">₹{inr(r.ltp)}</span>
              </div>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function MotivationCard() {
  const q = quoteOfTheDay()
  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="flex items-center justify-center bg-[#f3e7d3]">
        <img src="/motivation-band.webp" alt="CAN'T becomes CAN" className="h-32 w-auto max-w-full object-contain" />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <Badge variant="violet" shape="tag" className="self-start"><Sparkles />Today's motivation</Badge>
        <p className="mt-3 flex-1 text-[15px] font-semibold leading-snug">{q.text}</p>
        <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
          <span>A new line every morning · {q.index} of {q.total}</span>
          <Button variant="soft" size="sm" className="h-7">Share <ArrowUpRight /></Button>
        </div>
      </div>
    </Card>
  )
}

import { useMemo, useState } from 'react'
import { CalendarClock, Hourglass, Percent, PiggyBank, ShoppingBag, Sparkles, Target } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, GrowthChart, Skeleton } from '@/components/ui'
import { CalcField, CalcHero, CalcNote, CalcTable, CalcTick, CalcTile, TILE } from '@/components/common'
import { usePortfolio, rupees } from '@/hooks/usePortfolio'
import { futureCost, grow, lasts, lumpFor, monthFromNow, monthlyFor, rateFor, span, timeTo, todayMoney } from '@/lib/calc/goals'

/* Money planner (owner, 12 Dec 2026): every question a person asks about the
   future of their money, starting from their own Zerodha value. All answers
   use ONE money model (lib/calc/goals). A projection, not a promise. */

const MODES = [
  { k: 'grow', l: 'What will I have?', icon: Sparkles },
  { k: 'monthly', l: 'Monthly for a goal', icon: Target },
  { k: 'when', l: 'When will I reach it?', icon: CalendarClock },
  { k: 'rate', l: 'What return do I need?', icon: Percent },
  { k: 'cost', l: 'Cost of a future goal', icon: ShoppingBag },
  { k: 'last', l: 'How long will it last?', icon: Hourglass },
]
const GOALS = [[10e5, '10 L'], [25e5, '25 L'], [50e5, '50 L'], [1e7, '1 Cr'], [2e7, '2 Cr'], [5e7, '5 Cr']]
const YEARS = [1, 3, 5, 10, 15, 20, 25]
const RATES = [[8, 'Careful'], [10, 'Balanced'], [12, 'Normal'], [15, 'Good']]
const num = (v) => { const x = parseFloat(String(v).replace(/,/g, '')); return Number.isFinite(x) ? x : 0 }
const short = (v) => rupees(v, { short: true })
const yrLabel = (m) => (m === 0 ? 'Today' : m % 12 === 0 ? `${m / 12}y` : span(m))

/* Preset chips + a custom box: one control for every "pick a number". */
function Pick({ label, value, onChange, options, suffix, hint, width = 'w-28' }) {
  const isPreset = options.some(([v]) => v === num(value))
  return (
    <div className="min-w-0">
      <span className="mb-1 block text-xs font-semibold text-foreground/80">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">
        {options.map(([v, l]) => (
          <button key={v} type="button" onClick={() => onChange(String(v))}
            className={cn('h-9 rounded-full px-3 text-xs font-semibold', num(value) === v ? 'bg-ink text-ink-foreground' : 'bg-muted hover:bg-muted/70')}>{l}</button>
        ))}
        <CalcField value={value} onChange={onChange} suffix={suffix} className={width}
          inputClassName={cn('h-9', !isPreset && 'border-primary ring-2 ring-primary/30')} />
      </div>
      {hint && <span className="mt-1 block text-[11px] text-muted-foreground">{hint}</span>}
    </div>
  )
}

const yearsPick = (v, set, label = 'Duration') => (
  <Pick label={label} value={v} onChange={set} options={YEARS.map((y) => [y, `${y}y`])} suffix="yrs" hint="Pick, or type any length (7.5 = 7 years 6 months)." />
)
const ratePick = (v, set, label = 'Expected return a year') => (
  <Pick label={label} value={v} onChange={set} options={RATES.map(([r, l]) => [r, `${r}% ${l}`])} suffix="%" width="w-24"
    hint="8% ≈ debt / hybrid funds · 12% ≈ long-run equity average · 15% ≈ a very good equity run." />
)

function Chart({ rows, lines, goal }) {
  const data = rows.map((r) => ({ label: yrLabel(r.m), ...r, ...(goal ? { goal } : {}) }))
  if (data.length < 2) return null
  return <GrowthChart data={data} height={240} fmtY={short} hint="· hover for any year"
    series={[...lines, ...(goal ? [{ name: 'Goal', key: 'goal', tone: 'muted' }] : [])]} />
}

/* ---------------- the six questions ---------------- */

function GrowMode({ s, set, mine }) {
  const months = Math.round(num(s.years) * 12)
  const r = grow({ start: s.useMine ? mine : num(s.start), monthly: num(s.monthly), rate: num(s.rate), months, stepUp: num(s.stepUp) })
  const real = todayMoney({ amount: r.value, inflation: num(s.infl), months })
  const at = (rate) => grow({ start: s.useMine ? mine : num(s.start), monthly: num(s.monthly), rate, months, stepUp: num(s.stepUp) }).value
  return (
    <Two
      inputs={<>
        <StartPick s={s} set={set} mine={mine} />
        <CalcField label="Add every month" value={s.monthly} onChange={(v) => set({ monthly: v })} suffix="₹" hint="Your SIP or any amount you can add. 0 = nothing added." />
        <CalcField label="Raise the monthly amount every year by" value={s.stepUp} onChange={(v) => set({ stepUp: v })} suffix="%" hint="Step-up: most salaries rise, so SIPs can too. 0 = same amount always." />
        {yearsPick(s.years, (v) => set({ years: v }))}
        {ratePick(s.rate, (v) => set({ rate: v }))}
        <CalcField label="Inflation a year" value={s.infl} onChange={(v) => set({ infl: v })} suffix="%" hint="To show the result in today’s money." />
      </>}
      results={<>
        <CalcHero label={`In ${span(months)} (${monthFromNow(months)})`} value={rupees(r.value)} note={`at ${num(s.rate)}% a year`} />
        <div className="grid gap-3 sm:grid-cols-3">
          <CalcTile label="You put in" value={short(r.invested)} tone={TILE.in} />
          <CalcTile label="It earned" value={short(r.gain)} tone={TILE.growth} />
          <CalcTile label="In today’s money" value={short(real)} note={`after ${num(s.infl)}% inflation`} tone={TILE.erode} />
        </div>
        <Chart rows={r.rows} lines={[{ name: 'Value', key: 'value', tone: 'coral', area: true }, { name: 'Money put in', key: 'invested', tone: 'ink' }]} />
        <CalcTable columns={[{ key: 'l', label: 'If the return is', align: 'left' }, { key: 'v', label: `Value in ${span(months)}`, fmt: rupees }]}
          rows={[6, 8, 10, 12, 15, 18].map((x) => ({ l: `${x}% a year`, v: at(x), x }))} highlight={(row) => row.x === num(s.rate)} maxHeight="max-h-72" />
      </>}
    />
  )
}

function MonthlyMode({ s, set, mine }) {
  const months = Math.round(num(s.years) * 12)
  const start = s.useMine ? mine : num(s.start)
  const goal = s.todayGoal ? futureCost({ today: num(s.goal), inflation: num(s.infl), months }) : num(s.goal)
  const r = monthlyFor({ goal, start, rate: num(s.rate), months, stepUp: num(s.stepUp) })
  const flat = monthlyFor({ goal, start, rate: num(s.rate), months, stepUp: 0 })
  const lump = lumpFor({ goal, start, rate: num(s.rate), months })
  const path = grow({ start, monthly: r.monthly, rate: num(s.rate), months, stepUp: num(s.stepUp) })
  const byYears = [3, 5, 7, 10, 15, 20, 25].map((y) => {
    const g = s.todayGoal ? futureCost({ today: num(s.goal), inflation: num(s.infl), months: y * 12 }) : num(s.goal)
    return { l: `${y} years`, y, m: monthlyFor({ goal: g, start, rate: num(s.rate), months: y * 12, stepUp: num(s.stepUp) }).monthly }
  })
  const byRate = [8, 10, 12, 15].map((x) => ({ l: `${x}% a year`, x, m: monthlyFor({ goal, start, rate: x, months, stepUp: num(s.stepUp) }).monthly }))
  return (
    <Two
      inputs={<>
        <Pick label="My goal" value={s.goal} onChange={(v) => set({ goal: v })} options={GOALS} suffix="₹" width="w-36" hint={`= ${short(num(s.goal))}`} />
        <CalcTick checked={s.todayGoal} onChange={(v) => set({ todayGoal: v })} label="My goal is in today’s money"
          note={`Prices rise — at ${num(s.infl)}% inflation, ${short(num(s.goal))} today will cost ${short(futureCost({ today: num(s.goal), inflation: num(s.infl), months }))} then.`} />
        {s.todayGoal && <CalcField label="Inflation a year" value={s.infl} onChange={(v) => set({ infl: v })} suffix="%" />}
        {yearsPick(s.years, (v) => set({ years: v }), 'I want it in')}
        <StartPick s={s} set={set} mine={mine} />
        {ratePick(s.rate, (v) => set({ rate: v }))}
        <CalcField label="Raise the monthly amount every year by" value={s.stepUp} onChange={(v) => set({ stepUp: v })} suffix="%" hint="With a step-up you start smaller and raise it each year." />
      </>}
      results={<>
        {r.already
          ? <CalcHero label="Good news" value="₹0 a month needed" note={`What you already have grows to ${short(r.fromStart)} — above your goal of ${short(goal)}.`} />
          : <CalcHero label={`Invest every month for ${span(months)}`} value={rupees(r.monthly)}
              note={`${num(s.stepUp) ? `first year, then +${num(s.stepUp)}% every year` : 'the same amount every month'} · reaches ${short(goal)} by ${monthFromNow(months)}`} />}
        <div className="grid gap-3 sm:grid-cols-3">
          <CalcTile label={num(s.stepUp) ? 'Without step-up' : 'With 10% step-up'} tone={TILE.plain}
            value={rupees(num(s.stepUp) ? flat.monthly : monthlyFor({ goal, start, rate: num(s.rate), months, stepUp: 10 }).monthly)} note="a month" />
          <CalcTile label="Or one amount today" value={short(lump)} note="nothing monthly" tone={TILE.in} />
          <CalcTile label="Your money already covers" value={`${Math.min(100, (r.fromStart / goal) * 100).toFixed(0)}%`} note={`${short(start)} grows to ${short(r.fromStart)}`} tone={TILE.growth} />
        </div>
        {!r.already && <Chart rows={path.rows} goal={goal} lines={[{ name: 'Value', key: 'value', tone: 'coral', area: true }, { name: 'Money put in', key: 'invested', tone: 'ink' }]} />}
        <div className="grid gap-3 xl:grid-cols-2">
          <CalcTable columns={[{ key: 'l', label: 'If I give it', align: 'left' }, { key: 'm', label: 'Needed a month', fmt: rupees }]} rows={byYears}
            highlight={(row) => row.y * 12 === months} maxHeight="max-h-80" />
          <CalcTable columns={[{ key: 'l', label: 'If the return is', align: 'left' }, { key: 'm', label: 'Needed a month', fmt: rupees }]} rows={byRate}
            highlight={(row) => row.x === num(s.rate)} maxHeight="max-h-80" />
        </div>
      </>}
    />
  )
}

function WhenMode({ s, set, mine }) {
  const start = s.useMine ? mine : num(s.start)
  const r = timeTo({ goal: num(s.goal), start, monthly: num(s.monthly), rate: num(s.rate), stepUp: num(s.stepUp) })
  const path = r ? grow({ start, monthly: num(s.monthly), rate: num(s.rate), months: Math.max(r.months, 12), stepUp: num(s.stepUp) }) : null
  const more = [0, 25, 50, 100].map((p) => {
    const m = num(s.monthly) * (1 + p / 100)
    const t = timeTo({ goal: num(s.goal), start, monthly: m, rate: num(s.rate), stepUp: num(s.stepUp) })
    return { l: p ? `${rupees(m)} (+${p}%)` : `${rupees(m)} (now)`, t: t ? span(t.months) : 'more than 100 years', p }
  })
  return (
    <Two
      inputs={<>
        <Pick label="My goal" value={s.goal} onChange={(v) => set({ goal: v })} options={GOALS} suffix="₹" width="w-36" hint={`= ${short(num(s.goal))}`} />
        <CalcField label="I can add every month" value={s.monthly} onChange={(v) => set({ monthly: v })} suffix="₹" />
        <CalcField label="Raise it every year by" value={s.stepUp} onChange={(v) => set({ stepUp: v })} suffix="%" />
        <StartPick s={s} set={set} mine={mine} />
        {ratePick(s.rate, (v) => set({ rate: v }))}
      </>}
      results={<>
        {r ? <CalcHero label="You reach your goal in" value={span(r.months)} note={r.months ? `around ${monthFromNow(r.months)} · you put in ${short(r.invested)} of it` : 'You already have it.'} />
          : <CalcHero label="You reach your goal in" value="more than 100 years" note="Add more each month or use a step-up." />}
        {path && r.months > 0 && <Chart rows={path.rows} goal={num(s.goal)} lines={[{ name: 'Value', key: 'value', tone: 'coral', area: true }, { name: 'Money put in', key: 'invested', tone: 'ink' }]} />}
        <CalcTable columns={[{ key: 'l', label: 'If I add a month', align: 'left' }, { key: 't', label: 'Time to the goal' }]} rows={more} highlight={(row) => row.p === 0} maxHeight="max-h-72" />
      </>}
    />
  )
}

function RateMode({ s, set, mine }) {
  const months = Math.round(num(s.years) * 12)
  const start = s.useMine ? mine : num(s.start)
  const r = rateFor({ goal: num(s.goal), start, monthly: num(s.monthly), months, stepUp: num(s.stepUp) })
  const say = r == null ? ['bad', 'More than 60% a year — not realistic. Give it more time or add more each month.']
    : r <= 7 ? ['good', 'A fixed deposit or debt fund can usually give this.']
      : r <= 12 ? ['good', 'Realistic for a long-term equity mutual fund (5 years or more).']
        : r <= 16 ? ['warn', 'Needs a very good equity run — possible, not certain.']
          : ['bad', 'Higher than most investors earn for long. Give it more time or add more each month.']
  return (
    <Two
      inputs={<>
        <Pick label="My goal" value={s.goal} onChange={(v) => set({ goal: v })} options={GOALS} suffix="₹" width="w-36" hint={`= ${short(num(s.goal))}`} />
        {yearsPick(s.years, (v) => set({ years: v }), 'I want it in')}
        <CalcField label="I can add every month" value={s.monthly} onChange={(v) => set({ monthly: v })} suffix="₹" />
        <CalcField label="Raise it every year by" value={s.stepUp} onChange={(v) => set({ stepUp: v })} suffix="%" />
        <StartPick s={s} set={set} mine={mine} />
      </>}
      results={<>
        <CalcHero label="Return needed every year" value={r == null ? 'above 60%' : `${r.toFixed(1)}%`} note={`to turn ${short(start)} + ${rupees(num(s.monthly))} a month into ${short(num(s.goal))} in ${span(months)}`} />
        <CalcNote tone={say[0]}>{say[1]}</CalcNote>
      </>}
    />
  )
}

function CostMode({ s, set, mine }) {
  const months = Math.round(num(s.years) * 12)
  const later = futureCost({ today: num(s.cost), inflation: num(s.infl), months })
  const start = s.useMine ? mine : num(s.start)
  const r = monthlyFor({ goal: later, start, rate: num(s.rate), months, stepUp: num(s.stepUp) })
  return (
    <Two
      inputs={<>
        <CalcField label="What it costs today" value={s.cost} onChange={(v) => set({ cost: v })} suffix="₹" hint="A child’s education, a wedding, a house down-payment, a car…" />
        {yearsPick(s.years, (v) => set({ years: v }), 'I need it in')}
        <CalcField label="Its price rises every year by" value={s.infl} onChange={(v) => set({ infl: v })} suffix="%" hint="General inflation ≈ 6%; education ≈ 10%." />
        <StartPick s={s} set={set} mine={mine} defaultOff />
        {ratePick(s.rate, (v) => set({ rate: v }))}
        <CalcField label="Raise the monthly amount every year by" value={s.stepUp} onChange={(v) => set({ stepUp: v })} suffix="%" />
      </>}
      results={<>
        <CalcHero label={`It will cost in ${span(months)}`} value={rupees(later)} note={`${short(num(s.cost))} today, rising ${num(s.infl)}% a year`} />
        <div className="grid gap-3 sm:grid-cols-2">
          <CalcTile label="Invest every month" value={r.already ? '₹0' : rupees(r.monthly)} note={r.already ? 'what you set aside already covers it' : `for ${span(months)} at ${num(s.rate)}%`} tone={TILE.in} big />
          <CalcTile label="Or one amount today" value={short(lumpFor({ goal: later, start, rate: num(s.rate), months }))} tone={TILE.plain} big />
        </div>
      </>}
    />
  )
}

function LastMode({ s, set, mine }) {
  const corpus = s.useMine ? mine : num(s.start)
  const r = lasts({ corpus, withdraw: num(s.withdraw), rate: num(s.rate), rise: num(s.rise) })
  const safe = corpus * num(s.rate) / 1200
  return (
    <Two
      inputs={<>
        <StartPick s={s} set={set} mine={mine} label="Money I start with" />
        <CalcField label="I take out every month" value={s.withdraw} onChange={(v) => set({ withdraw: v })} suffix="₹" />
        <CalcField label="Raise what I take out every year by" value={s.rise} onChange={(v) => set({ rise: v })} suffix="%" hint="To keep up with prices (≈ 6%). 0 = the same amount always." />
        {ratePick(s.rate, (v) => set({ rate: v }), 'The rest earns a year')}
      </>}
      results={<>
        <CalcHero label="Your money lasts" value={r.forever ? '100 years +' : span(r.months)} note={r.forever ? 'it keeps growing faster than you take out' : `until about ${monthFromNow(r.months)} · you take out ${short(r.out)} in all`} />
        <CalcNote tone="info">Taking out up to <b>{rupees(safe)}</b> a month (only what it earns at {num(s.rate)}%) keeps {short(corpus)} untouched — if you never raise it.</CalcNote>
        <Chart rows={r.rows} lines={[{ name: 'Money left', key: 'value', tone: 'coral', area: true }, { name: 'Taken out so far', key: 'out', tone: 'ink' }]} />
      </>}
    />
  )
}

/* ---------------- shared bits ---------------- */

function StartPick({ s, set, mine, label = 'Money I already have', defaultOff }) {
  const on = s.useMine ?? !defaultOff
  return (
    <div className="space-y-2">
      <CalcTick checked={on} onChange={(v) => set({ useMine: v })} label={`${label}: my Zerodha value`} note={`${rupees(mine)} (holdings + mutual funds) — it keeps growing too.`} />
      {!on && <CalcField label={label} value={s.start} onChange={(v) => set({ start: v })} suffix="₹" hint="0 = start from nothing." />}
    </div>
  )
}

function Two({ inputs, results }) {
  return (
    <div className="grid gap-4 lg:grid-cols-12 lg:gap-5 [&>*]:min-w-0">
      <div className="space-y-4 rounded-2xl bg-muted/40 p-4 lg:col-span-5 2xl:col-span-4">{inputs}</div>
      <div className="space-y-4 lg:col-span-7 2xl:col-span-8">{results}</div>
    </div>
  )
}

export function ZerodhaFuture({ className }) {
  const { totals: t, state } = usePortfolio()
  const [mode, setMode] = useState('grow')
  const [st, setSt] = useState({})
  const mine = t?.value || 0
  const defaults = useMemo(() => ({
    useMine: true, start: '0', monthly: String(Math.round(t?.monthly_sip || 0)), stepUp: '0', years: '10', rate: '12', infl: '6',
    goal: '10000000', todayGoal: false, cost: '2000000', withdraw: '25000', rise: '6',
  }), [t?.monthly_sip])
  if (!t) return state === 'loading' ? <Skeleton className={cn('h-96 w-full rounded-3xl', className)} /> : null
  const s = { ...defaults, ...(st[mode] || {}) }
  if (mode === 'cost' && st.cost?.useMine == null) s.useMine = false
  if ((mode === 'when' || mode === 'rate') && !(st[mode]?.monthly)) s.monthly = String(Math.round(t.monthly_sip || 10000))
  const set = (patch) => setSt((o) => ({ ...o, [mode]: { ...(o[mode] || {}), ...patch } }))
  const Mode = { grow: GrowMode, monthly: MonthlyMode, when: WhenMode, rate: RateMode, cost: CostMode, last: LastMode }[mode]
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><PiggyBank className="size-5" />Money planner</h3>
        <span className="text-xs text-muted-foreground">starts from your Zerodha value {short(mine)} · a projection, not a promise</span>
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {MODES.map(({ k, l, icon: I }) => (
          <button key={k} type="button" onClick={() => setMode(k)}
            className={cn('inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold [&_svg]:size-4', mode === k ? 'bg-ink text-ink-foreground' : 'bg-muted hover:bg-muted/70')}>
            <I />{l}
          </button>
        ))}
      </div>
      <Mode s={s} set={set} mine={mine} />
      <p className="mt-3 text-xs text-muted-foreground">Returns are worked out every month; the monthly amount goes in at the start of each month. Real markets go up and down — use this to plan, not as a promise.</p>
    </Card>
  )
}

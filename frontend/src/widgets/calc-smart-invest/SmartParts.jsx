import { useMemo } from 'react'
import { Check, Pin, Receipt, Trash2, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'
import { CalcHead, CalcNote } from '@/components/common'
import { inr, inrS, ym } from '@/lib/calc/format'
import { simulateSmart } from '@/lib/calc/smart-invest'
import { runSmart } from '@/lib/calc/smart-params'

/* Goal mode: every route to the same goal, priced side by side. Click one
   and the whole plan below switches to it. */
export function GoalRoutes({ r, picked, onPick }) {
  const rows = r.scenarios || []
  const yrs = r.p.years
  if (!rows.length) return <CalcNote tone="warn">Tick at least one thing you can do — a monthly SIP, a yearly raise, or a lumpsum today. Without one of those there is nothing to work out.</CalcNote>
  const anyOk = rows.some((x) => x.ok)
  const idx = Math.min(picked, rows.length - 1)
  const sel = rows[idx]
  return (
    <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 shadow-soft">
      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">To reach {inrS(r.goalTarget)} in {yrs} years</p>
      {r.targetIsToday && <CalcNote tone="info">You asked for <b>{inrS(r.target)}</b> of today's buying power. At {r.inflation}% inflation that is <b>{inrS(r.goalTarget)}</b> in {yrs} years — the figure everything below is built to reach.</CalcNote>}
      {!anyOk ? <CalcNote tone="bad"><b>Not reachable this way.</b> None of the routes you ticked gets there in {yrs} years at {r.p.rate}%. Give it more years, lower the goal, or tick more boxes — a SIP you raise every year does far more work than a flat one.</CalcNote> : <>
        <p className="text-sm text-muted-foreground">There is more than one way to get there. Pick the one you can actually keep up with — the full plan appears underneath.</p>
        <div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((x, i) => {
            const sim = x.ok ? simulateSmart(x.p) : null
            const on = i === idx
            return (
              <button key={x.key} type="button" disabled={!x.ok} onClick={() => onPick(i)}
                className={cn('rounded-2xl border p-3 text-left transition-colors', on ? 'border-ink bg-primary-soft ring-2 ring-primary' : 'border-border bg-muted/40 hover:bg-primary-soft/50', !x.ok && 'opacity-50')}>
                <p className="font-bold">{on ? '● ' : ''}{x.label}</p>
                <p className="text-[11px] text-muted-foreground">{x.note}</p>
                {x.ok ? (
                  <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs tabular-nums">
                    <span className="text-muted-foreground">Monthly SIP</span><b className="text-right text-base">{x.p.sip > 0 ? inr(x.p.sip) : '—'}</b>
                    <span className="text-muted-foreground">Lumpsum today</span><b className="text-right">{x.p.lump > 0 ? inr(x.p.lump) : '—'}</b>
                    <span className="text-muted-foreground">Step-up</span><b className="text-right">{x.p.stepUp > 0 ? `${x.p.stepUp}%` : '—'}</b>
                    <span className="text-muted-foreground">You put in</span><b className="text-right">{inrS(sim.invested)}</b>
                  </div>
                ) : <p className="mt-2 text-xs">cannot reach the goal this way</p>}
              </button>
            )
          })}
        </div>
        {sel?.ok && (
          <div className="rounded-xl border-l-4 border-l-primary bg-primary-soft/70 px-4 py-3 text-sm leading-relaxed">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Your answer</p>
            {sel.p.lump > 0 && <>Put <b>{inr(sel.p.lump)}</b> in today. </>}
            {sel.p.sip > 0 && <>Invest <b className="text-base">{inr(sel.p.sip)}</b> every month{sel.p.stepUp > 0 ? <>, raising it <b>{sel.p.stepUp}%</b> each year — by the final year that is {inr(simulateSmart(sel.p).sipEnd)} a month.</> : <>, the same amount throughout.</>} </>}
            {sel.p.sip === 0 && sel.p.lump > 0 && <>That single amount does all of it. </>}
            Keep it up for <b>{yrs} years</b> at <b>{r.p.rate}%</b> a year.
          </div>
        )}
        <p className="text-xs text-muted-foreground"><b>The step-up route is worth a hard look:</b> raising a SIP with your income cuts the starting amount sharply. {r.p.rate}% a year is an assumption — the worse case below shows a poorer run.</p>
      </>}
    </div>
  )
}

function Step({ n, label, note, value, rule, strong }) {
  return (
    <div className={cn('flex items-baseline gap-3 py-2', rule && 'border-t border-border')}>
      {n && <span className="grid size-5 shrink-0 place-items-center self-center rounded-full bg-muted text-[10px] font-bold">{n}</span>}
      <span className="flex-1"><span className={cn('text-sm', strong ? 'font-bold' : 'font-semibold')}>{label}</span>{note && <span className="block text-xs text-muted-foreground">{note}</span>}</span>
      <b className={cn('whitespace-nowrap tabular-nums', strong ? 'text-lg' : 'text-sm')}>{value}</b>
    </div>
  )
}

/* What tax will take, in plain words — the same engine run twice ("sell once
   at the end" vs "use the free limit every year"); the person picks. */
export function TaxCard({ p, harvest, onHarvest }) {
  const once = useMemo(() => simulateSmart({ ...p, exemptYears: 1 }), [p])
  const many = useMemo(() => simulateSmart({ ...p, exemptYears: p.years }), [p])
  const cur = harvest ? many : once
  const b = cur.taxBreakdown
  if (!b) return null
  const legs = cur.legs || []
  const oneRate = legs.length === 1 ? legs[0].taxPct : null
  const keep = (s) => Math.max(0, s.final - (s.legTax || 0))
  const saved = once.legTax - many.legTax
  const opt = (on, pick, title, tag, line, times, s, ask) => (
    <button type="button" onClick={pick} className={cn('rounded-2xl border p-4 text-left', on ? 'border-ink bg-primary-soft ring-2 ring-primary' : 'border-border bg-muted/40 hover:bg-primary-soft/40')}>
      <span className="flex items-center gap-2"><b>{title}</b><span className="ml-auto rounded-full bg-card px-2 py-0.5 text-[10px] font-bold uppercase">{tag}</span></span>
      <span className="mt-1 block text-xs text-muted-foreground">{line}</span>
      <span className="mt-2 grid grid-cols-3 gap-2 text-xs">
        <span><span className="block text-[10px] font-bold uppercase text-muted-foreground">Free part</span><b>{times}</b></span>
        <span><span className="block text-[10px] font-bold uppercase text-muted-foreground">Tax</span><b>{inr(s.legTax)}</b></span>
        <span><span className="block text-[10px] font-bold uppercase text-muted-foreground">You keep</span><b>{inrS(keep(s))}</b></span>
      </span>
      <span className="mt-2 block text-xs text-muted-foreground"><b className="text-foreground">What it asks of you:</b> {ask}</span>
    </button>
  )
  return (
    <div className="space-y-3 rounded-2xl border border-border/60 bg-card p-4 shadow-soft">
      <CalcHead icon={<Receipt />} title="What tax will take — in plain words" right="an estimate, not a tax computation" />
      <CalcNote tone="good"><b>You are not taxed on the money you put in.</b> Tax applies only to what it <b>grew by</b> — and even then, a slice of the growth is free every year.</CalcNote>
      <div>
        <Step n="1" label="What your money grew by" note="everything it became, minus everything you put in" value={inr(b.gain)} />
        <Step n="2" label="The part that is tax-free" note={`${inr(b.exemptPerYear)} of growth is free in a financial year — counted ${b.exemptTimes === 1 ? 'once here' : `${b.exemptTimes} times here`}`} value={'− ' + inr(b.exemptUsed)} />
        <Step label="So this much is taxed" value={inr(b.taxable)} rule />
        <Step n="3" label={oneRate != null ? `Tax on it, at ${oneRate}%` : 'Tax on it'} note={oneRate != null ? null : legs.map((l) => `${l.label} at ${l.taxPct}%`).join(' · ')} value={'− ' + inr(b.tax)} />
        <Step n="4" label="What actually reaches you" note="the corpus, after that tax is paid" value={inr(keep(cur))} rule strong />
      </div>
      <p className="text-xs font-bold uppercase tracking-wider">How many times do you get the free part?</p>
      <div className="grid gap-3 md:grid-cols-2">
        {opt(!harvest, () => onHarvest(false), 'Sell it all at the end', 'simple', 'Leave it alone and sell when you need the money.', 'once', once, 'Nothing — this is what happens if you do not touch it.')}
        {opt(!!harvest, () => onHarvest(true), 'Take a little out every year', 'needs discipline', `Each year sell just enough to use the free limit and buy it back — ${p.years} free slices instead of one.`, `${p.years} times`, many, `Doing it every single year, ${p.years} times. Miss a year and that year's free part is gone.`)}
      </div>
      {saved > 0 && <CalcNote tone="good"><Check className="mr-1 inline size-3.5" />The yearly work would save about <b>{inr(saved)}</b> in tax over {p.years} years — roughly <b>{inrS(saved / p.years)}</b> a year.</CalcNote>}
      <CalcNote tone="info"><TriangleAlert className="mr-1 inline size-3.5" />Rates change with every Budget and differ by what you hold, so the tax boxes are editable. This is arithmetic on the total gain; your CA is the authority, not this calculator.</CalcNote>
    </div>
  )
}

/* Up to three pinned plans next to the one on screen. Each pin keeps the
   INPUTS and is worked out again by the same engine, so none goes stale. */
export function PinsTable({ pins, onUnpin, current }) {
  if (!pins.length) return null
  const cols = pins.map((pin) => {
    const r = runSmart(pin.snap)
    return { id: pin.id, name: pin.name, r }
  })
  const all = [...cols, { id: 'now', name: 'On screen now', r: current }]
  const best = Math.max(...all.map((c) => c.r.final))
  const rowsDef = [
    ['Lumpsum', (r) => inrS(r.p.lump)],
    ['SIP', (r) => `${inrS(r.p.sip)} ${r.p.freq}${r.p.stepUp ? ` +${r.p.stepUp}%/yr` : ''}`],
    ['Years', (r) => r.p.years],
    ['Return assumed', (r) => (r.p.legs.length > 1 ? `split · ${r.blended.toFixed(1)}%` : r.p.legs[0].rate + '%')],
    ['Withdrawal', (r) => (r.p.wd > 0 ? `${inrS(r.p.wd)} ${r.p.wdFreq}` : '—')],
    ['Total invested', (r) => inrS(r.invested)],
    ['Total withdrawn', (r) => inrS(r.withdrawn)],
    ['Value at end', (r) => inrS(r.final), true],
    ["In today's money", (r) => inrS(r.real)],
    ['Actual return a year', (r) => (r.xirr != null ? `${r.xirr.toFixed(2)}%` : '—')],
    ['Corpus', (r) => (r.depletedMonth === null ? 'survives' : `runs out ${ym(r.depletedMonth)}`)],
  ]
  return (
    <div className="space-y-2">
      <CalcHead icon={<Pin />} title="Plans side by side" right={`${pins.length} pinned`} />
      <div className="overflow-x-auto rounded-2xl border border-border/60 bg-card shadow-soft">
        <table className="w-full min-w-[34rem] text-sm">
          <thead>
            <tr className="bg-sand-soft/80">
              <th className="px-3 py-2 text-left text-[11px] font-bold uppercase text-muted-foreground">What changes</th>
              {all.map((c) => (
                <th key={c.id} className={cn('px-3 py-2 text-right font-bold', c.id === 'now' && 'bg-primary-soft')}>
                  {c.name}
                  {c.id !== 'now' && <Button size="icon-sm" variant="ghost" className="ml-1 align-middle" onClick={() => onUnpin(c.id)} aria-label="Unpin"><Trash2 /></Button>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rowsDef.map(([label, fn, strong]) => (
              <tr key={label} className="border-t border-border/60">
                <td className="px-3 py-2 text-muted-foreground">{label}</td>
                {all.map((c) => <td key={c.id} className={cn('px-3 py-2 text-right tabular-nums', strong && 'font-bold', strong && c.r.final >= best && 'bg-primary-soft', c.id === 'now' && !strong && 'bg-primary-soft/40')}>{fn(c.r)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

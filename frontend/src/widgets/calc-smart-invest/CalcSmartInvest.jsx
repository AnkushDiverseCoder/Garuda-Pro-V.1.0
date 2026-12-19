import { useMemo, useState } from 'react'
import { Flag, Landmark, Pin, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, ChartLegend, Donut, GrowthChart, toneBg } from '@/components/ui'
import { CalcHead, CalcHero, CalcNote, CalcPlansBar, CalcShell, CalcTable, CalcTile, MoneyKey, MONEY, TILE } from '@/components/common'
import { useCalcPlans } from '@/hooks/useCalc'
import { inr, inrS, ym } from '@/lib/calc/format'
import { short2 } from '@/lib/calc/smart-invest'
import { SMART_START, runSmart } from '@/lib/calc/smart-params'
import { SmartInputs } from './SmartInputs'
import { GoalRoutes, PinsTable, TaxCard } from './SmartParts'

const per = (f) => (f === 'yearly' ? 'a year' : f === 'quarterly' ? 'a quarter' : f === 'halfyearly' ? 'a half-year' : 'a month')

/* NEW in Pro: the whole plan as one bar — in, grew, out, tax, kept. */
function MoneyFlow({ r }) {
  const parts = [
    ['You put in', r.invested, MONEY.in],
    ['It earned', Math.max(0, r.netGain), MONEY.growth],
  ]
  const outs = [
    ['You took out', r.withdrawn, MONEY.out],
    ['Tax', r.tax, MONEY.erode],
    ['You keep', Math.max(0, r.final - r.tax), MONEY.corpus],
  ]
  const tot = Math.max(1, parts.reduce((t, x) => t + x[1], 0))
  const tot2 = Math.max(1, outs.reduce((t, x) => t + x[1], 0))
  const bar = (list, total) => (
    <div className="flex h-7 overflow-hidden rounded-full bg-muted">
      {list.filter((x) => x[1] > 0).map(([l, val, t]) => (
        <div key={l} className={cn('flex items-center justify-center overflow-hidden text-[10px] font-bold', toneBg(t))} style={{ width: `${val / total * 100}%` }}>
          <span className={cn('truncate px-1', t === 'ink' ? 'text-ink-foreground' : 'text-foreground')}>{val / total > 0.12 ? inrS(val) : ''}</span>
        </div>
      ))}
    </div>
  )
  return (
    <div className="space-y-2 rounded-2xl border border-border/60 bg-card p-4 shadow-soft">
      <p className="text-sm font-bold">Follow the money — where every rupee went</p>
      <div className="grid gap-2 md:grid-cols-[7rem_1fr] md:items-center"><span className="text-xs font-semibold text-muted-foreground">Money in</span>{bar(parts, tot)}</div>
      <div className="grid gap-2 md:grid-cols-[7rem_1fr] md:items-center"><span className="text-xs font-semibold text-muted-foreground">Money back</span>{bar(outs, tot2)}</div>
      <ChartLegend items={[...parts, ...outs].map(([l, val, t]) => ({ label: l, value: inrS(val), tone: t }))} />
    </div>
  )
}

/* Smart Invest — plan forwards (lumpsum + SIP + step-up + top-up + two
   withdrawals, one or two instruments) or work backwards from a goal.
   Maths unchanged from the old app (lib/calc/smart-invest.js). NEW in Pro:
   templates, foldable inputs, saved plans, money-flow bar, good vs bad chart. */
export function CalcSmartInvest({ className }) {
  const [v, setV] = useState(SMART_START)
  const [snap, setSnap] = useState(null)
  const [pins, setPins] = useState([])
  const [perLeg, setPerLeg] = useState(false)
  const { plans, save, remove } = useCalcPlans('smart')
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }))
  const apply = (patch) => setV((s) => ({ ...s, ...patch }))
  const calc = (over) => { const n = { ...v, ...over }; setV(n); setSnap(n) }
  const r = useMemo(() => (snap ? runSmart(snap) : null), [snap])
  const depleted = r && r.depletedMonth !== null

  const inputs = (
    <>
      <CalcPlansBar plans={plans} save={save} remove={remove} inputs={v} defaultName="My plan"
        summary={r ? { line: `ends at ${inrS(r.final)} after ${r.p.years}y${r.xirr != null ? ` · ${r.xirr.toFixed(1)}% a year` : ''}${depleted ? ' · runs out' : ''}`, final: Math.round(r.final) } : {}}
        onOpen={(x) => calc({ ...SMART_START, ...x })} />
      <SmartInputs v={v} set={set} apply={apply} />
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Button onClick={() => calc()}>{v.mode === 'goal' ? 'Work it out' : 'Calculate'}</Button>
        <Button variant="outline" disabled={!r || pins.length >= 3} onClick={() => setPins((p) => [...p, { id: Date.now(), name: `Plan ${p.length + 1}`, snap }])} title="Keep this answer to compare with another idea"><Pin />Pin{pins.length ? ` ${pins.length}/3` : ''}</Button>
      </div>
    </>
  )

  if (!r) {
    return (
      <CalcShell className={className} pdf={false} inputs={inputs}
        results={<>
          <CalcHero label="Smart Invest" value="Every kind of plan, in one place">
            <p className="mt-2 text-sm opacity-85">Lumpsum, SIP with yearly raise, yearly top-ups, a monthly pension and a yearly withdrawal, split across two instruments, with inflation, a bad-market case and tax — all on one timeline.</p>
          </CalcHero>
          <div className="grid gap-3 md:grid-cols-2">
            <CalcNote tone="good"><b>Plan → Result</b> takes what you can invest and shows where it lands — year by year.</CalcNote>
            <CalcNote tone="info"><b>Goal → What I need</b> takes the amount you want and prices every route to it — SIP, step-up, lumpsum — so you pick the one that fits your life.</CalcNote>
          </div>
          <MoneyKey />
          <p className="text-sm text-muted-foreground">Tip: open <b>Start from a template</b> on the left for Retirement, Child education, House or Monthly income, change a few boxes, then press Calculate.</p>
        </>} />
    )
  }

  const legCols = [MONEY.out, MONEY.growth]
  return (
    <CalcShell className={className} title={v.mode === 'goal' ? `Smart Invest — goal ${inrS(r.goalTarget)}` : `Smart Invest — ${inrS(r.final)} in ${r.p.years} years`} inputs={inputs}
      results={<>
        {snap.mode === 'goal' && <GoalRoutes r={r} picked={snap.picked || 0} onPick={(i) => calc({ picked: i })} />}
        <PinsTable pins={pins} current={r} onUnpin={(id) => setPins((p) => p.filter((x) => x.id !== id))} />

        <CalcHead icon={<Sparkles />} title={snap.mode === 'goal' ? 'The plan that gets you there' : 'Your plan'} right={depleted ? 'Corpus runs out' : 'Corpus survives'} />
        <CalcHero label={`Value after ${r.p.years} years`} value={inrS(r.final)} note={`${inrS(r.real)} in today's money · ${r.xirr != null ? `your plan's actual return ${r.xirr.toFixed(2)}% a year` : ''}`} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
          <CalcTile label="Total invested" value={inrS(r.invested)} tone={TILE.in} />
          <CalcTile label="Total withdrawn" value={inrS(r.withdrawn)} tone={TILE.out} />
          <CalcTile label="Wealth gained" value={inrS(r.netGain)} tone={TILE.growth} />
          <CalcTile label={`If returns are only ${r.worseRate}%`} value={inrS(r.bad.final)} tone={TILE.plain} />
          <CalcTile label="Tax on gains" value={inrS(r.tax)} tone={TILE.erode} />
          <CalcTile label="Money multiplied" value={`${r.multiple.toFixed(2)}×`} note="(kept + taken out) ÷ put in" tone={TILE.corpus} />
        </div>
        <CalcNote tone={depleted ? 'bad' : 'good'}>
          {depleted ? `The balance runs dry in ${ym(r.depletedMonth)}.` : `You put in ${inrS(r.invested)}${r.topUps > 0 ? ` (including ${inrS(r.topUps)} of yearly top-ups)` : ''}, took out ${inrS(r.withdrawn)}, and still hold ${inrS(r.final)}.`}
        </CalcNote>
        {depleted && r.fix && (
          <CalcNote tone="warn">
            <b>What would make it last:</b>
            {r.fix.maxWd != null && r.fix.maxWd > 0 && <span className="block">• Withdraw at most <b>{inrS(r.fix.maxWd)}</b> {per(r.p.wdFreq)} instead of {inrS(r.p.wd)} — the largest this plan survives.</span>}
            {r.fix.maxWd === 0 && <span className="block">• Even a tiny regular withdrawal breaks this plan — the yearly withdrawal alone is too heavy.</span>}
            {r.fix.needLump != null && r.fix.needLump > 0 && <span className="block">• Or start with <b>{inrS(r.fix.needLump)} more</b> today ({inrS(r.p.lump + r.fix.needLump)} in total) and the withdrawal survives all {r.p.years} years.</span>}
            {r.fix.maxWd == null && r.fix.needLump == null && <span className="block">• No sensible lumpsum rescues this one — the withdrawals are too large for the return assumed.</span>}
          </CalcNote>
        )}
        {r.miles && (r.miles.levels.length > 0 || r.miles.cross) && (
          <div className="flex flex-wrap gap-2 rounded-2xl bg-sand-soft/60 p-3">
            <span className="flex w-full items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"><Flag className="size-3.5" />Milestones along the way</span>
            {r.miles.levels.map((m) => <span key={m.amount} className="rounded-full bg-card px-3 py-1 text-xs">crosses <b>{inrS(m.amount)}</b> in year <b>{m.label.replace('y', '')}</b></span>)}
            {r.miles.cross && <span className="rounded-full bg-primary-soft px-3 py-1 text-xs">what it <b>earned overtakes what you put in</b> in year <b>{r.miles.cross.replace('y', '')}</b></span>}
          </div>
        )}

        <MoneyFlow r={r} />

        <div className="rounded-2xl border border-border/60 bg-card p-3 shadow-soft">
          <p className="mb-1 px-1 text-sm font-bold">Your plan against a bad market ({r.worseRate}%)</p>
          <GrowthChart fmtY={inrS}
            data={r.chart.map((c, i) => ({ ...c, bad: r.bad.chart[i]?.value ?? 0 }))}
            series={[{ name: 'Value', key: 'value', tone: MONEY.corpus, area: true }, { name: 'Invested', key: 'invested', tone: MONEY.in }, { name: `Only ${r.worseRate}%`, key: 'bad', tone: 'muted' }]} />
        </div>
        <CalcNote tone="warn"><b>If the market does worse.</b> At {r.worseRate}% instead of {r.p.rate}% you would end with <b>{inrS(r.bad.final)}</b> rather than {inrS(r.final)} — a gap of <b>{inrS(Math.max(0, r.final - r.bad.final))}</b>. Plan for the lower line and treat the higher one as a bonus.</CalcNote>

        {r.legs && r.legs.length > 1 && (() => {
          const inTot = r.legs.reduce((t, l) => t + l.invested, 0) || 1
          const endTot = r.legs.reduce((t, l) => t + l.final, 0) || 1
          const pIn = r.legs.map((l) => l.invested / inTot * 100)
          const pEnd = r.legs.map((l) => l.final / endTot * 100)
          const drift = pEnd[1] - pIn[1]
          return <>
            <CalcHead icon={<Landmark />} title="Where the money actually went" right={`${r.blended.toFixed(2)}% blended`} />
            <div className="grid gap-4 rounded-2xl border border-border/60 bg-card p-4 shadow-soft md:grid-cols-[auto_auto_1fr] md:items-center">
              {[['What you put in', pIn, inrS(inTot)], ['What you ended with', pEnd, inrS(endTot)]].map(([t, vals, sub]) => (
                <div key={t} className="flex flex-col items-center gap-1.5">
                  <p className="text-[11px] font-bold uppercase text-muted-foreground">{t}</p>
                  <Donut size={140} segments={r.legs.map((l, k) => ({ value: vals[k], tone: legCols[k] }))} centerTop={vals[1].toFixed(0) + '%'} centerBottom={short2(r.legs[1].label)} />
                  <p className="text-xs text-muted-foreground">{sub}</p>
                </div>
              ))}
              <div className="space-y-2">
                <ChartLegend items={r.legs.map((l, k) => ({ label: l.label, value: `${pIn[k].toFixed(0)}% → ${pEnd[k].toFixed(0)}%`, tone: legCols[k] }))} />
                <p className="text-sm text-muted-foreground">{Math.abs(drift) < 0.5 ? 'The mix barely moved — the two grew at much the same pace.'
                  : <><b className="text-foreground">{short2(r.legs[drift > 0 ? 1 : 0].label)}</b> grew from <b>{(drift > 0 ? pIn[1] : pIn[0]).toFixed(0)}%</b> of the plan to <b>{(drift > 0 ? pEnd[1] : pEnd[0]).toFixed(0)}%</b> — a drift of <b>{Math.abs(drift).toFixed(1)} points</b> nobody chose. Left alone, a plan quietly becomes riskier; rebalance it.</>}</p>
              </div>
            </div>
            <CalcTable
              columns={[
                { key: 'label', label: 'Instrument', align: 'left' }, { key: 'rate', label: 'Return', fmt: (x) => x + '%' },
                { key: 'invested', label: 'You put in', fmt: inr }, { key: 'growth', label: 'Growth', fmt: inr, money: 'gain' },
                { key: 'withdrawn', label: 'Taken out', fmt: (x) => (x ? inr(x) : '—'), money: 'out' }, { key: 'final', label: 'Value at end', fmt: inr },
                { key: 'tax', label: 'Tax', fmt: (x) => (x ? '−' + inr(x) : '—'), money: 'out' }, { key: 'net', label: 'After tax', fmt: inr, cls: () => 'font-bold' },
              ]}
              rows={r.legs.map((l) => ({ ...l, net: Math.max(0, l.final - l.tax) }))}
              footer={{ label: 'Total', rate: r.blended.toFixed(2) + '%', invested: inr(r.legs.reduce((t, l) => t + l.invested, 0)), growth: inr(r.legs.reduce((t, l) => t + l.growth, 0)), withdrawn: inr(r.withdrawn), final: inr(r.final), tax: '−' + inr(r.legTax), net: inr(Math.max(0, r.final - r.legTax)) }} />
            {r.withdrawn > 0 && <p className="text-xs text-muted-foreground">Withdrawals are taken pro-rata — a slice out of each instrument in proportion to what it holds — so the mix keeps its shape.</p>}
          </>
        })()}

        <TaxCard p={r.p} harvest={!!snap.harvest} onHarvest={(h) => calc({ harvest: h })} />

        {(r.p.sipAfter > 0 || r.p.topUpAfter > 0 || r.p.sipYears > 0 || r.p.topUpYears > 0) && (() => {
          const lastIn = Math.ceil(Math.max(r.p.sip > 0 ? r.sipStopMonth : 0, r.p.topUp > 0 ? r.topUpStopMonth : 0) / 12)
          const idle = r.p.years - lastIn
          return (
            <CalcNote tone="info"><b>Your plan runs in stages:</b> {inr(r.p.lump)} goes in today
              {r.p.sip > 0 && <>, the SIP of {inr(r.p.sip)} starts in <b>year {r.p.sipAfter + 1}</b> and runs to <b>year {Math.ceil(r.sipStopMonth / 12)}</b></>}
              {r.p.topUp > 0 && <>, and the yearly top-up of {inr(r.p.topUp)} runs from <b>year {r.p.topUpAfter + 1}</b> to <b>year {Math.ceil(r.topUpStopMonth / 12)}</b></>}.
              {idle > 0 && <> After year <b>{lastIn}</b> you add nothing more — the money compounds by itself for the last {idle} {idle === 1 ? 'year' : 'years'}.</>}
            </CalcNote>
          )
        })()}
        {r.p.wd > 0 && <p className="text-sm text-muted-foreground">Withdrawals run from <b>year {r.p.wdAfter + 1}</b> to <b>year {Math.ceil(r.wdEndMonth / 12)}</b>{r.p.wdStepUp > 0 && <>, starting at {inr(r.p.wd)} and reaching <b>{inr(r.wdEnd)}</b> by the end</>}.</p>}

        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-bold">Year-by-year breakdown</p>
          {r.legs?.length > 1 && <Button size="sm" variant="outline" className="ml-auto" onClick={() => setPerLeg((x) => !x)}>{perLeg ? 'Show the combined total' : 'Show it per instrument'}</Button>}
        </div>
        {(!perLeg || !(r.legs?.length > 1)) ? (
          <CalcTable
            columns={[
              { key: 'y', label: 'Year', align: 'left', fmt: (x) => 'Year ' + x }, { key: 'opening', label: 'Opening', fmt: inr },
              { key: 'sip', label: 'SIP each time', fmt: (x) => (x ? inr(x) : '—') }, { key: 'invested', label: 'Invested', fmt: inr },
              { key: 'interest', label: 'Growth', fmt: inr, money: 'gain' }, { key: 'withdrawn', label: 'Withdrawn', fmt: (x) => (x ? inr(x) : '—'), money: 'out' },
              { key: 'closing', label: 'Closing', fmt: inr, cls: () => 'font-bold' },
            ]}
            rows={r.rows} footer={{ y: 'Total', invested: inr(r.invested - r.p.lump), interest: inr(r.interest), withdrawn: inr(r.withdrawn), closing: inr(r.final) }} />
        ) : (
          <CalcTable
            columns={[
              { key: 'y', label: 'Year', align: 'left', fmt: (x) => 'Year ' + x },
              { key: 'a_add', label: `${short2(r.legs[0].label)} in`, fmt: (x) => (x ? inr(x) : '—') }, { key: 'a_grow', label: 'grew', fmt: inr, money: 'gain' },
              { key: 'a_wd', label: 'out', fmt: (x) => (x ? inr(x) : '—'), money: 'out' }, { key: 'a_close', label: 'held', fmt: inr },
              { key: 'b_add', label: `${short2(r.legs[1].label)} in`, fmt: (x) => (x ? inr(x) : '—') }, { key: 'b_grow', label: 'grew', fmt: inr, money: 'gain' },
              { key: 'b_wd', label: 'out', fmt: (x) => (x ? inr(x) : '—'), money: 'out' }, { key: 'b_close', label: 'held', fmt: inr },
              { key: 'closing', label: 'Total', fmt: inr, cls: () => 'font-bold' },
            ]}
            rows={r.rows.map((x) => ({ y: x.y, a_add: x.legs[0].added, a_grow: x.legs[0].growth, a_wd: x.legs[0].withdrawn, a_close: x.legs[0].closing, b_add: x.legs[1].added, b_grow: x.legs[1].growth, b_wd: x.legs[1].withdrawn, b_close: x.legs[1].closing, closing: x.closing }))}
            footer={{ y: 'Total', a_add: inr(r.legs[0].invested), a_grow: inr(r.legs[0].growth), a_wd: inr(r.legs[0].withdrawn), a_close: inr(r.legs[0].final), b_add: inr(r.legs[1].invested), b_grow: inr(r.legs[1].growth), b_wd: inr(r.legs[1].withdrawn), b_close: inr(r.legs[1].final), closing: inr(r.final) }} />
        )}
        <p className="text-xs text-muted-foreground">One monthly timeline throughout, so a withdrawal reduces the balance the rest compounds on. Weekly SIPs count 52 instalments a year (about {inr(r.monthlyEquivalent)} a month). The yearly top-up is added at each year end and does not take the step-up. Returns are assumed steady; real markets are not — that is what the bad-market line is for.</p>
      </>} />
  )
}

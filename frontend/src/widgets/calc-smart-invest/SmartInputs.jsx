import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CalcField, CalcSelect, CalcTick } from '@/components/common'
import { inrS, num } from '@/lib/calc/format'
import { FREQ, VEHICLES, WD_FREQ, catOf, splitHint, vehOf } from '@/lib/calc/smart-invest'
import { SMART_TEMPLATES } from '@/lib/calc/smart-params'

/* A section of the inputs that folds away (keeps the long form easy). */
function Fold({ title, tone, open = true, badge, children }) {
  const bg = { coral: 'bg-coral-soft', sand: 'bg-sand-soft', primary: 'bg-primary-soft', muted: 'bg-muted' }[tone]
  return (
    <details open={open} className="group rounded-2xl border border-border/60 bg-card [&_summary::-webkit-details-marker]:hidden">
      <summary className={cn('flex cursor-pointer list-none items-center gap-2 rounded-2xl px-3 py-2 text-[11px] font-bold uppercase tracking-wider', bg)}>
        {title}
        {badge && <span className="rounded-full bg-card px-2 py-0.5 text-[10px] normal-case tracking-normal">{badge}</span>}
        <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 p-3">{children}</div>
    </details>
  )
}
const Two = ({ children }) => <div className="grid grid-cols-2 gap-2">{children}</div>

/* Everything a person types into Smart Invest. v = the inputs object,
   set(key)(value) changes one box, apply(patch) changes several. */
export function SmartInputs({ v, set, apply }) {
  const goal = v.mode === 'goal'
  const pickVeh = (side) => (x) => {
    if (x === 'other') apply({ [`v${side}`]: x, [`r${side}`]: '10', [`t${side}`]: '12.5' })
    else { const k = vehOf(x).cats[0]; apply({ [`v${side}`]: x, [`c${side}`]: k.v, [`r${side}`]: String(k.rate), [`t${side}`]: String(k.tax) }) }
  }
  const pickCat = (side) => (x) => { const k = catOf(v[`v${side}`], x); apply({ [`c${side}`]: x, [`r${side}`]: String(k.rate), [`t${side}`]: String(k.tax) }) }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
        {[['plan', 'Plan → Result'], ['goal', 'Goal → What I need']].map(([k, l]) => (
          <button key={k} type="button" onClick={() => set('mode')(k)}
            className={cn('rounded-full px-2 py-2 text-xs font-bold transition-colors', v.mode === k ? 'bg-ink text-ink-foreground shadow-soft' : 'text-muted-foreground hover:text-foreground')}>{l}</button>
        ))}
      </div>

      <Fold title="Start from a template" tone="sand" open={false}>
        <div className="grid gap-1.5">
          {SMART_TEMPLATES.map((t) => (
            <button key={t.v} type="button" onClick={() => apply(t.set)} className="rounded-xl bg-sand-soft/60 px-3 py-2 text-left text-sm hover:bg-primary-soft">
              <b>{t.l}</b><span className="block text-xs text-muted-foreground">{t.note}</span>
            </button>
          ))}
        </div>
      </Fold>

      {goal && (
        <Fold title="Your goal" tone="primary">
          <CalcField label="Goal to achieve" value={v.target} onChange={set('target')} suffix="₹" />
          <CalcTick checked={v.targetIsToday} onChange={set('targetIsToday')} label="That is what it costs today" note={`grow it for inflation — ${inrS(num(v.target))} now will cost more by then`} />
          <Two>
            <CalcField label="Years to achieve" value={v.years} onChange={set('years')} suffix="years" />
            <CalcField label="Return (p.a.)" value={v.rate} onChange={set('rate')} suffix="%" />
          </Two>
          <p className="text-xs font-bold">What effort can you make?</p>
          <CalcTick checked={v.canSip} onChange={set('canSip')} label="I can invest every month (SIP)" />
          <CalcTick checked={v.canStepUp} onChange={set('canStepUp')} label="I can raise it a little every year" />
          {v.canStepUp && <CalcField label="Raise it by" value={v.goalStepUp} onChange={set('goalStepUp')} suffix="% a yr" hint="roughly your expected salary rise" />}
          <CalcTick checked={v.canLump} onChange={set('canLump')} label="I can invest a lumpsum today" />
          {v.canLump && <CalcField label="Lumpsum I can put in" value={v.goalLump} onChange={set('goalLump')} suffix="₹" />}
        </Fold>
      )}

      <Fold title={goal ? 'Optional yearly top-up' : 'Invest'} tone="coral" open={!goal}>
        {!goal && <>
          <Two>
            <CalcField label="Lumpsum today" value={v.lump} onChange={set('lump')} suffix="₹" />
            <CalcField label="Regular SIP" value={v.sip} onChange={set('sip')} suffix="₹" />
          </Two>
          <CalcSelect label="Invest frequency" value={v.freq} onChange={set('freq')} options={FREQ} />
          <Two>
            <CalcField label="SIP starts after" value={v.sipAfter} onChange={set('sipAfter')} suffix="years" hint="0 = start now" />
            <CalcField label="SIP invest for" value={v.sipYears} onChange={set('sipYears')} suffix="years" hint="blank = till the end" />
          </Two>
          <CalcField label="Annual step-up" value={v.stepUp} onChange={set('stepUp')} suffix="%" hint="SIP rises by this every year" />
        </>}
        <CalcField label="Yearly top-up" value={v.topUp} onChange={set('topUp')} suffix="₹" hint="a lumpsum added once a year, apart from the SIP" />
        <Two>
          <CalcField label="Top-up starts after" value={v.topUpAfter} onChange={set('topUpAfter')} suffix="years" />
          <CalcField label="Top-up for" value={v.topUpYears} onChange={set('topUpYears')} suffix="years" hint="blank = till the end" />
        </Two>
      </Fold>

      {!goal && (
        <Fold title="Where the money goes" tone="primary" badge={v.split ? 'split in two' : `${v.rate}%`}>
          <CalcTick checked={v.split} onChange={set('split')} label="Split across two instruments" note="e.g. some in a debt fund, the rest in a mutual fund — each grows and is taxed its own way" />
          {v.split ? <>
            {['A', 'B'].map((s, i) => (
              <div key={s} className={cn('space-y-2 rounded-xl border-l-4 p-2.5', i ? 'border-l-primary bg-primary-soft/50' : 'border-l-sand bg-sand-soft/70')}>
                <p className="text-[11px] font-bold uppercase">Instrument {i + 1}</p>
                <CalcSelect value={v[`v${s}`]} onChange={pickVeh(s)} options={[...VEHICLES.map((z) => ({ v: z.v, l: z.l })), { v: 'other', l: 'Other — I will name it' }]} />
                {v[`v${s}`] === 'other'
                  ? <CalcField type="text" value={v[`name${s}`]} onChange={set(`name${s}`)} hint="what is it called?" />
                  : <CalcSelect value={v[`c${s}`]} onChange={pickCat(s)} options={vehOf(v[`v${s}`]).cats.map((z) => ({ v: z.v, l: z.l }))} />}
                <Two>
                  <CalcField label="Return" value={v[`r${s}`]} onChange={set(`r${s}`)} suffix="%" />
                  <CalcField label="Tax on gains" value={v[`t${s}`]} onChange={set(`t${s}`)} suffix="%" />
                </Two>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">How much of each stream goes to <b>instrument 1</b> (the rest goes to 2):</p>
            <CalcField label="Lumpsum → 1" value={v.splitLump} onChange={set('splitLump')} suffix="%" hint={splitHint(v.splitLump, v.rA, v.rB)} />
            <CalcField label="SIP → 1" value={v.splitSip} onChange={set('splitSip')} suffix="%" hint={splitHint(v.splitSip, v.rA, v.rB)} />
            <CalcField label="Top-up → 1" value={v.splitTop} onChange={set('splitTop')} suffix="%" hint={splitHint(v.splitTop, v.rA, v.rB)} />
          </> : <CalcField label="Expected return (p.a.)" value={v.rate} onChange={set('rate')} suffix="%" />}
          <CalcField label="Plan period" value={v.years} onChange={set('years')} suffix="years" />
        </Fold>
      )}

      <Fold title="Withdraw" tone="sand" open={num(v.wd) > 0 || num(v.wy) > 0} badge={num(v.wd) > 0 ? inrS(num(v.wd)) : 'none'}>
        <Two>
          <CalcField label="Withdrawal" value={v.wd} onChange={set('wd')} suffix="₹" hint="0 = none" />
          <CalcSelect label="Frequency" value={v.wdFreq} onChange={set('wdFreq')} options={WD_FREQ} />
        </Two>
        <Two>
          <CalcField label="Start after" value={v.wdAfter} onChange={set('wdAfter')} suffix="years" />
          <CalcField label="Withdraw for" value={v.wdYears} onChange={set('wdYears')} suffix="years" hint="blank = till the end" />
        </Two>
        <CalcField label="Withdrawal rises by" value={v.wdWithInfl ? v.infl : v.wdStepUp} onChange={set('wdStepUp')} suffix="% a yr" disabled={v.wdWithInfl} />
        <CalcTick checked={v.wdWithInfl} onChange={set('wdWithInfl')} label="Keep pace with inflation" note={`raise it ${num(v.infl)}% a year so what it BUYS stays the same`} />
        <p className="pt-1 text-xs font-bold">A second, yearly withdrawal <span className="font-normal text-muted-foreground">— runs alongside, e.g. fees or a premium</span></p>
        <CalcField label="Yearly withdrawal" value={v.wy} onChange={set('wy')} suffix="₹" />
        <Two>
          <CalcField label="Start after" value={v.wyAfter} onChange={set('wyAfter')} suffix="years" />
          <CalcField label="Withdraw for" value={v.wyYears} onChange={set('wyYears')} suffix="years" />
        </Two>
        <CalcField label="It rises by" value={v.wyStepUp} onChange={set('wyStepUp')} suffix="% a yr" />
      </Fold>

      <Fold title="Reality check" tone="muted" open={false} badge={`${v.infl}% inflation · ${v.worse}% bad case`}>
        <Two>
          <CalcField label="Inflation" value={v.infl} onChange={set('infl')} suffix="%" />
          <CalcField label="If returns are only" value={v.worse} onChange={set('worse')} suffix="%" />
        </Two>
        <Two>
          <CalcField label="Tax on gains" value={v.ltcg} onChange={set('ltcg')} suffix="%" />
          <CalcField label="Tax-free gain a year" value={v.exempt} onChange={set('exempt')} suffix="₹" />
        </Two>
      </Fold>
    </div>
  )
}

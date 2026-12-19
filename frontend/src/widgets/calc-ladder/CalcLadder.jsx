import { useMemo, useState } from 'react'
import { Coins, Plus, Trash2, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, GrowthChart } from '@/components/ui'
import { CalcField, CalcGroup, CalcHead, CalcHero, CalcNote, CalcPlansBar, CalcSelect, CalcShell, CalcTable, CalcTile, MONEY, TILE } from '@/components/common'
import { useCalcPlans } from '@/hooks/useCalc'
import { inr, inrS, pct, num } from '@/lib/calc/format'
import { ladder } from '@/lib/calc/tools'

const START = {
  x: '1', year: String(new Date().getFullYear() + 1), dir: 'fwd', rate: '12', sb: '3', years: '10',
  people: [{ name: 'Family head', x: '1' }, { name: 'Spouse', x: '0.50' }, { name: 'First child', x: '0.10' }],
}

/* Twelve bars, one per month: what that month asks. The heaviest is marked. */
function MonthBars({ months, heaviest }) {
  const max = Math.max(1, ...months.map((m) => m.asks))
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-soft">
      <p className="mb-3 text-sm font-bold">What each month asks</p>
      <div className="flex h-40 items-end gap-1 sm:gap-2">
        {months.map((m) => (
          <div key={m.m} className="flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className="hidden text-[10px] tabular-nums text-muted-foreground sm:block">{inrS(m.asks).replace('₹', '')}</span>
            <div className={cn('w-full rounded-t-md', m.m === heaviest ? 'bg-coral' : 'bg-primary/70')} style={{ height: `${Math.max(3, m.asks / max * 100)}%` }} />
            <span className={cn('text-[10px] font-semibold', m.m === heaviest && 'text-coral')}>{m.m}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* The Zero to Hero Ladder — the owner's own savings method: put aside
   X × the day number, every day of a real calendar year. Maths unchanged
   from the old app; NEW: month bars and saved plans. */
export function CalcLadder({ className }) {
  const [v, setV] = useState(START)
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }))
  const setPerson = (i, k, val) => setV((s) => ({ ...s, people: s.people.map((p, j) => (j === i ? { ...p, [k]: val } : p)) }))
  const { plans, save, remove } = useCalcPlans('ladder')
  const r = useMemo(() => ladder({ x: num(v.x), year: num(v.year, new Date().getFullYear() + 1), dir: v.dir, rate: num(v.rate), sb: num(v.sb), years: num(v.years, 1), people: v.people.map((p) => ({ name: p.name, x: num(p.x) })) }), [v])

  return (
    <CalcShell className={className} title={`Zero to Hero Ladder ${r.Y}`}
      inputs={<>
        <CalcPlansBar plans={plans} save={save} remove={remove} inputs={v} defaultName={`Ladder ${r.Y} · X ₹${v.x}`}
          summary={{ line: `${inrS(r.total)} in ${r.Y} · ${inrS(r.fv)} after ${r.n} yrs` }} onOpen={(x) => setV({ ...START, ...x })} />
        <CalcGroup title="Your ladder" tone="coral">
          <CalcField label="Your X — rupees per day-number" value={v.x} onChange={set('x')} suffix="₹" hint="Day 1 costs this. Day 200 costs 200 times this." />
          <CalcField label="Calendar year" value={v.year} onChange={set('year')} hint={r.leap ? `${r.Y} is a leap year — 366 days` : `${r.Y} — 365 days`} />
          <CalcSelect label="Direction" value={v.dir} onChange={set('dir')} options={[{ v: 'fwd', l: 'Forward — smallest on 1 Jan, climbing' }, { v: 'rev', l: 'Reverse — heaviest on 1 Jan, easing' }]} hint="Same total either way. Forward is easier to begin; reverse is easier to finish." />
        </CalcGroup>
        <CalcGroup title="Where it grows" tone="primary">
          <CalcField label="Savings account rate" value={v.sb} onChange={set('sb')} suffix="%" hint="what it earns while it waits for 31 December" />
          <CalcField label="Return once invested" value={v.rate} onChange={set('rate')} suffix="%" />
          <CalcField label="Repeat for" value={v.years} onChange={set('years')} suffix="years" />
        </CalcGroup>
        <CalcGroup title="Household ladders" tone="sand">
          <p className="flex gap-1.5 text-xs leading-snug text-muted-foreground"><Users className="mt-0.5 size-3.5 shrink-0" />Everybody gets their own X, sized to what they can really find. A child's comes from pocket money.</p>
          {v.people.map((p, i) => (
            <div key={i} className="flex gap-1.5">
              <input value={p.name} placeholder="Name" onChange={(e) => setPerson(i, 'name', e.target.value)} className="h-10 min-w-0 flex-1 rounded-xl border border-input bg-card px-3 text-sm shadow-soft" />
              <input value={p.x} type="number" placeholder="X" onChange={(e) => setPerson(i, 'x', e.target.value)} className="h-10 w-20 rounded-xl border border-input bg-card px-3 text-sm font-semibold shadow-soft" />
              <Button size="icon" variant="ghost" disabled={v.people.length <= 1} onClick={() => setV((s) => ({ ...s, people: s.people.filter((_, j) => j !== i) }))} aria-label="Remove"><Trash2 /></Button>
            </div>
          ))}
          {v.people.length < 8 && <Button size="sm" variant="soft" onClick={() => setV((s) => ({ ...s, people: [...s.people, { name: '', x: '0.25' }] }))}><Plus />Add a person</Button>}
        </CalcGroup>
      </>}
      results={<>
        <CalcHead icon={<Coins />} title="The Zero to Hero Ladder" right={`${inrS(r.total)} in ${r.Y}`} />
        <CalcHero label={`Saved during ${r.Y}`} value={inr(r.total)} note={`${inrS(r.pot)} invested on 31 December · ${inrS(r.fv)} after ${r.n} year${r.n === 1 ? '' : 's'}`} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <CalcTile label={`Heaviest month (${r.heaviest.m})`} value={inr(r.heaviest.asks)} tone={TILE.in} />
          <CalcTile label="Average per day" value={inr(r.perDay)} tone={TILE.plain} />
          <CalcTile label="Last day of the year" value={inr(r.months[11].last)} tone={TILE.in} />
          <CalcTile label="Savings interest" value={inr(r.interest)} note="while it waits" tone={TILE.growth} />
          <CalcTile label="Invested on 31 Dec" value={inrS(r.pot)} tone={TILE.corpus} />
        </div>
        <CalcNote tone="warn"><b>Choose your X from the heaviest month, never from the yearly total.</b> This ladder asks <b>{inr(r.heaviest.asks)}</b> in {r.heaviest.m} alone — {pct(r.total ? r.heaviest.asks / r.total * 100 : 0)} of the year. If that does not fit inside one month, pick a smaller X. A finished small ladder beats an abandoned large one.</CalcNote>
        <CalcNote tone="good"><b>You are probably already paying it.</b> This ladder averages <b>{inr(r.perDay)} a day</b> — about what {r.near.k} costs ({inr(r.near.per)} a day, {inr(r.near.per * r.N)} a year). The money is already leaving the house; this only changes where it goes.</CalcNote>
        <MonthBars months={r.months} heaviest={r.heaviest.m} />
        <CalcTable maxHeight="max-h-[24rem]" highlight={(m) => m.m === r.heaviest.m}
          columns={[
            { key: 'm', label: 'Month', align: 'left' }, { key: 'days', label: 'Days' }, { key: 'first', label: 'First day', fmt: inr },
            { key: 'last', label: 'Last day', fmt: inr }, { key: 'asks', label: 'That month asks', fmt: inr, cls: () => 'font-bold' }, { key: 'run', label: 'Saved so far', fmt: inr },
          ]}
          rows={r.months} footer={{ m: 'Year', days: r.N, asks: inr(r.total), run: inr(r.total) }} />

        <CalcHead title={`Running it for ${r.n} ${r.n === 1 ? 'year' : 'years'} — each pot invested on 31 December`} />
        <div className="rounded-2xl border border-border/60 bg-card p-3 shadow-soft">
          <GrowthChart data={r.chart} fmtY={inrS} series={[{ name: 'Value', key: 'value', tone: MONEY.corpus, area: true }, { name: 'Set aside', key: 'invested', tone: MONEY.in }]} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <CalcTile big label={`After ${r.n} years`} value={inrS(r.fv)} tone={TILE.corpus} />
          <CalcTile label="Out of your pocket" value={inrS(r.invested)} tone={TILE.in} />
          <CalcTile label="Everything else" value={inrS(r.gains)} tone={TILE.growth} />
        </div>
        <CalcTable maxHeight="max-h-[20rem]"
          columns={[
            { key: 'y', label: 'Year', align: 'left', fmt: (x) => 'Year ' + x }, { key: 'opening', label: 'Opening', fmt: inr },
            { key: 'growth', label: 'Growth', fmt: inr, money: 'gain' }, { key: 'added', label: 'Your ladder', fmt: inr }, { key: 'closing', label: 'Value', fmt: inr, cls: () => 'font-bold' },
          ]}
          rows={r.rows} footer={{ y: 'Total', growth: inr(r.gains), added: inr(r.pot * r.n), closing: inr(r.fv) }} />

        <CalcHead icon={<Users />} title="The household — everybody on their own rung" />
        <CalcTable
          columns={[
            { key: 'name', label: 'Who', align: 'left' }, { key: 'x', label: 'Their X', fmt: (x) => '₹' + x.toFixed(2) },
            { key: 'dec', label: `${r.heaviest.m} asks`, fmt: inr }, { key: 'total', label: `Saved in ${r.Y}`, fmt: inr, cls: () => 'font-bold' },
          ]}
          rows={r.household} footer={{ name: 'The household', x: '₹' + r.famX.toFixed(2), dec: inr(r.famX * r.unitDec), total: inr(r.famTotal) }} />
        <CalcNote tone="good">{r.household.length} small {r.household.length === 1 ? 'ladder' : 'ladders'} in one house raise <b>{inr(r.famTotal)}</b> in a year, and nobody was asked for a number that frightened them. That is the point of splitting X.</CalcNote>
      </>} />
  )
}

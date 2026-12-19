import { useMemo, useState } from 'react'
import { ArrowDownWideNarrow, Plus, ShieldAlert, Sparkles, TrendingUp, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, ChartLegend, Donut, GrowthChart } from '@/components/ui'
import { CalcField, CalcGroup, CalcHead, CalcHero, CalcNote, CalcPlansBar, CalcSelect, CalcShell, CalcTable, CalcTile, MONEY, TILE } from '@/components/common'
import { useCalcPlans } from '@/hooks/useCalc'
import { inr, inrS, num } from '@/lib/calc/format'
import { VEHICLES, catOf, vehOf } from '@/lib/calc/smart-invest'
import { TRADE_TYPES, bucketLabel, simulateTrading, tradingWarnings, typeOf } from '@/lib/calc/tools'

const BUCKET_TONE = ['primary', 'coral', 'sand']
const BUCKET_BG = ['border-l-primary bg-primary-soft/50', 'border-l-coral bg-coral-soft/50', 'border-l-sand bg-sand-soft/70']

function Bucket({ b, idx, onChange, onRemove, canRemove }) {
  const veh = vehOf(b.vehicle)
  const set = (patch) => onChange({ ...b, ...patch })
  return (
    <div className={cn('space-y-2 rounded-xl border-l-4 p-2.5', BUCKET_BG[idx])}>
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold">#{idx + 1}</span>
        {canRemove && <Button size="icon-sm" variant="ghost" className="ml-auto" onClick={onRemove} aria-label="Remove"><X /></Button>}
      </div>
      <CalcSelect value={b.vehicle} onChange={(v) => { const c = vehOf(v).cats[0]; set({ vehicle: v, cat: c.v, rate: String(c.rate), tax: String(c.tax) }) }} options={VEHICLES.map((v) => ({ v: v.v, l: v.l }))} />
      <CalcSelect value={b.cat} onChange={(c) => { const x = catOf(b.vehicle, c); set({ cat: c, rate: String(x.rate), tax: String(x.tax) }) }} options={veh.cats.map((c) => ({ v: c.v, l: c.l }))} />
      <div className="grid grid-cols-3 gap-1.5">
        <CalcField label="Share" value={b.pct} onChange={(v) => set({ pct: v })} suffix="%" />
        <CalcField label="Return" value={b.rate} onChange={(v) => set({ rate: v })} suffix="%" />
        <CalcField label="Tax" value={b.tax} onChange={(v) => set({ tax: v })} suffix="%" />
      </div>
    </div>
  )
}

const START = {
  capital: '100000', years: '1', type: 'swing', monthly: '2', traded: '100000',
  chargePct: String(typeOf('swing').charge), slipPct: String(typeOf('swing').slip), taxPct: String(typeOf('swing').tax),
  wdPct: '30', invYears: '5', infl: '6', buckets: [{ vehicle: 'mf', cat: 'flexi', pct: '100', rate: '12', tax: '12.5' }],
}

/* Smart Trading: what trading earns after charges, slippage and tax, how
   much is drawn as cash, and what the rest becomes once invested. Maths
   unchanged from the old app; plans can be saved and reopened. */
export function CalcSmartTrading({ className }) {
  const [v, setV] = useState(START)
  const [go, setGo] = useState(0)
  const { plans, save, remove } = useCalcPlans('trading')
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }))
  const pickType = (t) => { const T = typeOf(t); setV((s) => ({ ...s, type: t, traded: String(Math.round(num(s.capital) * T.turns)), chargePct: String(T.charge), slipPct: String(T.slip), taxPct: String(T.tax) })) }
  const setBucket = (i, b) => setV((s) => ({ ...s, buckets: s.buckets.map((x, k) => (k === i ? b : x)) }))
  const allocTotal = v.buckets.reduce((t, b) => t + num(b.pct), 0)
  const balance = () => setV((s) => { const n = s.buckets.length, each = Math.floor(100 / n); return { ...s, buckets: s.buckets.map((b, k) => ({ ...b, pct: String(k === n - 1 ? 100 - each * (n - 1) : each) })) } })

  // nothing recalculates until Calculate is pressed (a half-typed number never flashes)
  const r = useMemo(() => simulateTrading({
    capital: num(v.capital), years: Math.max(0.1, num(v.years, 1)), type: v.type, monthly: num(v.monthly), traded: num(v.traded),
    chargePct: num(v.chargePct), slipPct: num(v.slipPct), taxPct: num(v.taxPct), wdPct: Math.min(100, Math.max(0, num(v.wdPct))),
    invYears: Math.max(0.1, num(v.invYears, 1)), infl: num(v.infl),
    buckets: v.buckets.map((b) => ({ vehicle: b.vehicle, cat: b.cat, label: bucketLabel(b), pct: Math.max(0, num(b.pct)), rate: num(b.rate), tax: Math.max(0, num(b.tax)) })),
  }), [go]) // eslint-disable-line react-hooks/exhaustive-deps
  const warns = tradingWarnings(r)
  const T = typeOf(r.p.type)

  return (
    <CalcShell className={className} title={`Trading plan — ${inrS(r.cap)} at ${r.p.monthly}% a month`}
      inputs={<>
        <CalcPlansBar plans={plans} save={save} remove={remove} inputs={v} defaultName={`${typeOf(v.type).l} ${inrS(num(v.capital))}`}
          summary={{ line: `${typeOf(v.type).l} · ${v.monthly}% a month · ${inrS(num(v.capital))}` }} onOpen={(x) => { setV({ ...START, ...x }); setGo((g) => g + 1) }} />
        <CalcGroup title="The trading" tone="primary">
          <CalcField label="Capital" value={v.capital} onChange={set('capital')} suffix="₹" />
          <CalcField label="Duration of trading" value={v.years} onChange={set('years')} suffix="years" />
          <CalcSelect label="Type of trading" value={v.type} onChange={pickType} options={TRADE_TYPES.map((t) => ({ v: t.v, l: t.l }))} hint="sets typical costs and tax below" />
          <CalcField label="Return in a month" value={v.monthly} onChange={set('monthly')} suffix="%" hint={`= ${(num(v.monthly) * 12).toFixed(2)}% a year, before costs and tax`} />
        </CalcGroup>
        <CalcGroup title="What it costs" tone="coral">
          <CalcField label="Value you trade in a month" value={v.traded} onChange={set('traded')} suffix="₹" hint={num(v.capital) > 0 ? `${(num(v.traded) / num(v.capital)).toFixed(2)}× your capital` : ''} />
          <div className="grid grid-cols-2 gap-2">
            <CalcField label="Charges" value={v.chargePct} onChange={set('chargePct')} suffix="%" />
            <CalcField label="Slippage" value={v.slipPct} onChange={set('slipPct')} suffix="%" />
          </div>
          <CalcField label="Tax on trading gains" value={v.taxPct} onChange={set('taxPct')} suffix="%" hint={typeOf(v.type).tax_note} />
        </CalcGroup>
        <CalcGroup title="Take out / put away" tone="sand">
          <CalcField label="Withdraw" value={v.wdPct} onChange={set('wdPct')} suffix="% profit" hint="taken out as cash; the rest is invested below" />
          {v.buckets.map((b, i) => <Bucket key={i} b={b} idx={i} onChange={(x) => setBucket(i, x)} onRemove={() => setV((s) => ({ ...s, buckets: s.buckets.filter((_, k) => k !== i) }))} canRemove={v.buckets.length > 1} />)}
          <div className="flex flex-wrap items-center gap-2">
            {v.buckets.length < 3 && <Button size="sm" variant="soft" onClick={() => setV((s) => ({ ...s, buckets: [...s.buckets, { vehicle: 'debt', cat: 'short', pct: '0', rate: '7', tax: '30' }] }))}><Plus />Add</Button>}
            {Math.abs(allocTotal - 100) > 0.01 && <Button size="sm" variant="outline" onClick={balance}>Balance to 100%</Button>}
            <span className="ml-auto text-xs font-bold">{allocTotal.toFixed(allocTotal % 1 ? 1 : 0)}% allocated{Math.abs(allocTotal - 100) > 0.01 ? '' : ' ✓'}</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <CalcField label="Invested for" value={v.invYears} onChange={set('invYears')} suffix="years" />
            <CalcField label="Inflation" value={v.infl} onChange={set('infl')} suffix="%" />
          </div>
        </CalcGroup>
        <Button className="w-full" onClick={() => setGo((g) => g + 1)}>Calculate</Button>
      </>}
      results={go === 0 ? (
        <CalcNote tone="info"><b>Smart Trading</b> plans the whole arc: what your trading earns after charges and tax, how much you draw as cash, and what the rest becomes once invested somewhere quieter. Fill in the left and press <b>Calculate</b>.</CalcNote>
      ) : <>
        {warns.map(([tone, msg], k) => <CalcNote key={k} tone={tone === 'bad' ? 'bad' : 'warn'}>{msg}</CalcNote>)}
        <CalcHead icon={<TrendingUp />} title="What the trading earns" right={`${T.l} · ${r.p.years} year${r.p.years === 1 ? '' : 's'}`} />
        <CalcHero label="Grand P/L after every charge and tax" value={`${r.grandPL >= 0 ? '▲ ' : '▼ '}${inr(Math.abs(r.grandPL))}`} note={`${r.onCapitalPct.toFixed(1)}% on your ${inrS(r.cap)} capital`} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <CalcTile label="Return a month" value={`${r.p.monthly}%`} tone={TILE.plain} />
          <CalcTile label="Return a year" value={`${r.yearlyPct.toFixed(2)}%`} tone={TILE.plain} />
          <CalcTile label="Gross profit" value={inrS(r.totals.gross)} tone={TILE.growth} />
          <CalcTile label="Charges + slippage" value={'−' + inrS(r.totals.cost)} tone={TILE.erode} />
          <CalcTile label="Tax" value={'−' + inrS(r.totals.tax)} tone={TILE.erode} />
        </div>
        <CalcNote tone={r.costPctOfGross >= 35 ? 'warn' : 'good'}>
          Every month you make <b>{inr(r.perMonth.gross)}</b> gross on {inrS(r.cap)}. Trading <b>{inrS(r.perMonth.traded)}</b> costs <b>{inr(r.perMonth.cost)}</b> in charges and slippage — <b>{r.costPctOfGross.toFixed(0)}% of the gross</b>. Tax takes {inr(r.perMonth.tax)}, leaving <b>{inr(r.perMonth.net)}</b> in hand.
        </CalcNote>
        <CalcTable columns={[{ key: 'k', label: 'One month, rupee by rupee', align: 'left' }, { key: 'v', label: 'Amount', fmt: (x) => (x < 0 ? '−' + inr(-x) : inr(x)), money: 'gain' }]}
          rows={[
            { k: 'Gross profit', v: r.perMonth.gross },
            { k: `Charges (${r.p.chargePct}% of ${inrS(r.perMonth.traded)})`, v: -r.perMonth.charges },
            { k: `Slippage (${r.p.slipPct}% round trip)`, v: -r.perMonth.slip },
            { k: `Tax (${r.p.taxPct}%)`, v: -r.perMonth.tax },
          ]} footer={{ k: 'Net in hand each month', v: inr(r.perMonth.net) }} />

        <CalcHead icon={<ArrowDownWideNarrow />} title="Take out, or put away" right={`${r.p.wdPct}% withdrawn`} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <CalcTile big label="Withdrawn as cash" value={inrS(r.totals.wd)} tone={TILE.out} />
          <CalcTile big label="Re-invested" value={inrS(r.totals.re)} tone={TILE.in} />
          <CalcTile label="Invested each month" value={inr(r.perMonth.re)} tone={TILE.plain} />
        </div>

        <CalcHead icon={<Sparkles />} title="Where the rest is invested" right={`${r.blended.toFixed(2)}% blended · ${r.p.invYears} years`} />
        {r.idlePct > 0 && <CalcNote tone="warn">Your buckets add up to <b>{r.allocPct.toFixed(1)}%</b>, so <b>{r.idlePct.toFixed(1)}%</b> — {inr(r.idleCash)} in total — sits as <b>cash earning nothing</b>. Use <b>Balance to 100%</b> if that was not deliberate.</CalcNote>}
        <div className="grid gap-4 rounded-2xl border border-border/60 bg-card p-3 shadow-soft md:grid-cols-[auto_1fr] md:items-center">
          <div className="flex flex-col items-center gap-3 px-3">
            <Donut size={150} segments={[...r.buckets.map((b, i) => ({ value: b.pct, tone: BUCKET_TONE[i] })), ...(r.idlePct > 0 ? [{ value: r.idlePct, tone: 'muted' }] : [])]} centerTop="at the end" centerBottom={inrS(r.afterTax)} />
            <ChartLegend className="justify-center" items={[...r.buckets.map((b, i) => ({ label: b.label, value: b.pct + '%', tone: BUCKET_TONE[i] })), ...(r.idlePct > 0 ? [{ label: 'Idle cash', value: r.idlePct.toFixed(1) + '%', tone: 'muted' }] : [])]} />
          </div>
          <GrowthChart data={r.rows.length > 1 ? r.rows.map((x) => ({ label: 'Y' + x.y, value: x.closing })) : [{ label: 'Y0', value: 0 }, ...r.rows.map((x) => ({ label: 'Y' + x.y, value: x.closing }))]} fmtY={inrS} series={[{ name: 'Invested pot', key: 'value', tone: MONEY.corpus, area: true }]} />
        </div>
        <CalcTable
          columns={[
            { key: 'label', label: 'Where', align: 'left' }, { key: 'pct', label: 'Share', fmt: (x) => x + '%' }, { key: 'monthly', label: 'A month', fmt: inr },
            { key: 'rate', label: 'Return', fmt: (x) => x + '%' }, { key: 'contributed', label: 'Put in', fmt: inr }, { key: 'gain', label: 'Growth', fmt: inr, money: 'gain' },
            { key: 'tax', label: 'Tax', fmt: (x) => (x ? '−' + inr(x) : '—'), money: 'out' }, { key: 'afterTax', label: 'Value', fmt: inr, cls: () => 'font-bold' },
          ]}
          rows={r.buckets}
          footer={{ label: 'Total', pct: r.allocPct.toFixed(0) + '%', monthly: inr(r.perMonth.re), rate: r.blended.toFixed(2) + '%', contributed: inr(r.contributed), gain: inr(r.invGain), tax: '−' + inr(r.invTax), afterTax: inr(r.afterTax) }} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <CalcTile label="You put in" value={inrS(r.contributed)} tone={TILE.in} />
          <CalcTile label="Growth earned" value={inrS(r.invGain)} tone={TILE.growth} />
          <CalcTile label="Tax on gains" value={'−' + inrS(r.invTax)} tone={TILE.erode} />
          <CalcTile label="Value at the end" value={inrS(r.afterTax)} tone={TILE.corpus} />
          <CalcTile label="In today's money" value={inrS(r.real)} tone={TILE.erode} />
        </div>
        <CalcTable columns={[
          { key: 'y', label: 'Year', align: 'left', fmt: (x) => 'Year ' + x }, { key: 'opening', label: 'Opening', fmt: inr },
          { key: 'added', label: 'Added', fmt: (x) => (x ? inr(x) : '—') }, { key: 'growth', label: 'Growth', fmt: inr, money: 'gain' }, { key: 'closing', label: 'Closing', fmt: inr, cls: () => 'font-bold' },
        ]} rows={r.rows} footer={{ y: 'Total', added: inr(r.contributed), growth: inr(r.invGain), closing: inr(r.pot) }} />

        <CalcHead icon={<ShieldAlert />} title="Reality check" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <CalcTile label="Cash withdrawn" value={inrS(r.totals.wd)} tone={TILE.out} />
          <CalcTile label="Investment value" value={inrS(r.afterTax)} tone={TILE.growth} />
          <CalcTile big label="Everything together" value={inrS(r.totalOut)} tone={TILE.corpus} />
          <CalcTile label={`At only ${(r.p.monthly / 2).toFixed(2)}% a month`} value={inrS(r.halfPot)} tone={TILE.in} />
        </div>
        <CalcNote tone="warn">The last figure is the same plan with <b>half the edge</b>. If it still works for you, the plan is robust. If only the first one works, the plan depends on being right every month — and no one is.</CalcNote>
      </>} />
  )
}

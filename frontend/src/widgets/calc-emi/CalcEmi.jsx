import { useMemo, useState } from 'react'
import { Landmark } from 'lucide-react'
import { ChartLegend, Donut, GrowthChart } from '@/components/ui'
import { CalcField, CalcGroup, CalcHead, CalcHero, CalcNote, CalcSelect, CalcShell, CalcTable, CalcTile, MONEY, TILE } from '@/components/common'
import { inr, inrS, num, ym } from '@/lib/calc/format'
import { LOAN_RATES, emi } from '@/lib/calc/tools'

/* Loan EMI with monthly extra + up to three one-time prepayments and the full
   month-wise schedule. Maths unchanged from the old app. */
export function CalcEmi({ className }) {
  const [type, setType] = useState('Home')
  const [P, setP] = useState('3000000')
  const [rate, setRate] = useState('8.6')
  const [tenure, setTenure] = useState('20')
  const [unit, setUnit] = useState('Years')
  const [start, setStart] = useState(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-05` })
  const [extra, setExtra] = useState('0')
  const [ots, setOts] = useState([['0', '12'], ['0', '24'], ['0', '36']])
  const setOt = (i, j, v) => setOts((o) => o.map((x, k) => (k === i ? (j ? [x[0], v] : [v, x[1]]) : x)))

  const r = useMemo(() => emi({ principal: num(P), rate: num(rate), tenure: num(tenure, 1), unit, start, extra: num(extra), oneTimes: ots.map(([a, m]) => [num(a), Math.round(num(m))]) }), [P, rate, tenure, unit, start, extra, ots])

  return (
    <CalcShell className={className} title={`${type} loan EMI`}
      inputs={<>
        <CalcGroup title="The loan" tone="coral">
          <CalcSelect label="Loan type" value={type} onChange={(t) => { setType(t); setRate(String(LOAN_RATES[t])) }} options={Object.keys(LOAN_RATES)} />
          <CalcField label="Loan amount" value={P} onChange={setP} suffix="₹" />
          <CalcField label="Interest rate (p.a.)" value={rate} onChange={setRate} suffix="%" hint={`typical ${type}: ~${LOAN_RATES[type]}%`} />
          <div className="grid grid-cols-[1fr_7rem] gap-2">
            <CalcField label="Tenure" value={tenure} onChange={setTenure} />
            <CalcSelect label="Unit" value={unit} onChange={setUnit} options={['Years', 'Months']} />
          </div>
          <CalcField label="First EMI date" type="date" value={start} onChange={setStart} />
        </CalcGroup>
        <CalcGroup title="Prepayments (optional)" tone="primary">
          <CalcField label="Extra every month" value={extra} onChange={setExtra} suffix="₹" hint="added to every EMI" />
          {ots.map(([a, m], i) => (
            <div key={i} className="grid grid-cols-[1fr_6rem] gap-2">
              <CalcField label={`One-time #${i + 1}`} value={a} onChange={(v) => setOt(i, 0, v)} suffix="₹" />
              <CalcField label="in month #" value={m} onChange={(v) => setOt(i, 1, v)} />
            </div>
          ))}
        </CalcGroup>
      </>}
      results={!r.closes
        ? <CalcNote tone="bad">At {rate}% the EMI barely covers the interest, so the loan never closes in this tenure. Shorten the tenure or add a prepayment.</CalcNote>
        : <>
          <CalcHead icon={<Landmark />} title={`${type} loan`} right={`closes in ${ym(r.actualMonths)}`} />
          <CalcHero label="Monthly EMI" value={inr(r.emi)} note={`closes on ${r.closesOn} · total paid ${inrS(r.totalPaid)}`} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <CalcTile label="Principal" value={inrS(r.principal)} tone={TILE.in} />
            <CalcTile label="Total interest" value={inrS(r.totalInt)} tone={TILE.erode} />
            <CalcTile label="Loan closes in" value={ym(r.actualMonths)} tone={TILE.plain} />
            <CalcTile label="Interest is" value={r.totalPaid ? Math.round(r.totalInt / r.totalPaid * 100) + '%' : '0%'} note="of all you pay" tone={TILE.out} />
          </div>
          {r.hasPrepay && (
            <CalcNote tone="good">
              <b>Interest saved: {inr(r.intSaved)}</b> · loan ends <b>{r.monthsSaved} months</b> earlier.
              <span className="block text-xs text-muted-foreground">Without prepayment you would pay {inr(r.intWithout)} interest over {ym(r.n)}; your prepayments cut it to {inr(r.totalInt)}.</span>
            </CalcNote>
          )}
          <div className="grid gap-4 rounded-2xl border border-border/60 bg-card p-3 shadow-soft md:grid-cols-[1fr_auto] md:items-center">
            <GrowthChart data={r.chart} fmtY={inrS} series={[{ name: 'Loan outstanding', key: 'value', tone: MONEY.in, area: true }]} />
            <div className="flex flex-col items-center gap-3 px-3">
              <Donut size={140} centerTop="Interest" centerBottom={r.totalPaid ? Math.round(r.totalInt / r.totalPaid * 100) + '%' : '0%'}
                segments={[{ value: r.principal, tone: MONEY.in }, { value: r.totalInt, tone: MONEY.erode }]} />
              <ChartLegend items={[{ label: 'Principal', value: inrS(r.principal), tone: MONEY.in }, { label: 'Interest', value: inrS(r.totalInt), tone: MONEY.erode }]} />
            </div>
          </div>
          <p className="text-xs font-semibold text-muted-foreground">Month-wise schedule · {r.rows.length} months · one-time months highlighted</p>
          <CalcTable maxHeight="max-h-[30rem]" highlight={(x) => x.oneTime > 0}
            columns={[
              { key: 'm', label: '#', align: 'left' },
              { key: 'date', label: 'Date', align: 'left' },
              { key: 'opening', label: 'Opening', fmt: inr },
              { key: 'emi', label: 'EMI', fmt: inr },
              { key: 'extra', label: 'Extra', fmt: (v) => (v ? inr(v) : '—') },
              { key: 'oneTime', label: 'One-time', fmt: (v) => (v ? inr(v) : '—') },
              { key: 'interest', label: 'Interest', fmt: inr, money: 'out' },
              { key: 'principal', label: 'Principal', fmt: inr },
              { key: 'closing', label: 'Closing', fmt: inr, cls: () => 'font-bold' },
            ]}
            rows={r.rows} footer={{ date: 'Total', interest: inr(r.totalInt), principal: inr(r.principal), closing: inr(r.totalPaid) }} />
        </>} />
  )
}

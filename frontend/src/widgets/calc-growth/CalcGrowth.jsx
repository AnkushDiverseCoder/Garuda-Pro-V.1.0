import { useMemo, useState } from 'react'
import { ArrowDownWideNarrow, Repeat, TrendingUp } from 'lucide-react'
import { ChartLegend, Donut, GrowthChart } from '@/components/ui'
import { CalcField, CalcGroup, CalcHead, CalcHero, CalcNote, CalcSelect, CalcShell, CalcTable, CalcTile, MONEY, TILE } from '@/components/common'
import { inr, inrS, pct, num, ym } from '@/lib/calc/format'
import { lumpsum, sip, swp } from '@/lib/calc/tools'

const yr = (v) => 'Year ' + v

/* Lumpsum, SIP (with yearly step-up) and SWP — one widget, mode = 'lumpsum' |
   'sip' | 'swp'. Maths unchanged from the old app; NEW: the answer also in
   today's money (after inflation). */
export function CalcGrowth({ mode = 'sip', className }) {
  const [amt, setAmt] = useState(mode === 'lumpsum' ? '100000' : mode === 'sip' ? '10000' : '2000000')
  const [wd, setWd] = useState('15000')
  const [freq, setFreq] = useState('monthly')
  const [rate, setRate] = useState(mode === 'swp' ? '9' : '12')
  const [years, setYears] = useState(mode === 'swp' ? '20' : '10')
  const [step, setStep] = useState('0')
  const [infl, setInfl] = useState('6')

  const r = useMemo(() => (mode === 'lumpsum' ? lumpsum({ amount: num(amt), rate: num(rate), years: num(years, 1) })
    : mode === 'sip' ? sip({ amount: num(amt), freq, rate: num(rate), years: num(years, 1), stepUp: num(step) })
      : swp({ corpus: num(amt), withdrawal: num(wd), rate: num(rate), years: num(years, 1) })), [mode, amt, wd, freq, rate, years, step])
  const n = Math.max(1, Math.round(num(years, 1)))
  const deflate = (v) => v / Math.pow(1 + num(infl) / 100, n)

  const inputs = (
    <>
      <CalcGroup title={mode === 'swp' ? 'Your corpus' : 'What you invest'} tone="coral">
        <CalcField label={mode === 'lumpsum' ? 'One-time investment' : mode === 'sip' ? 'Investment amount' : 'Starting corpus'} value={amt} onChange={setAmt} suffix="₹" />
        {mode === 'sip' && <CalcSelect label="Frequency" value={freq} onChange={setFreq} options={[{ v: 'monthly', l: 'Monthly' }, { v: 'quarterly', l: 'Quarterly' }, { v: 'yearly', l: 'Yearly' }]} />}
        {mode === 'sip' && <CalcField label="Annual step-up" value={step} onChange={setStep} suffix="%" hint="raise the SIP every year (optional)" />}
        {mode === 'swp' && <CalcField label="Monthly withdrawal" value={wd} onChange={setWd} suffix="₹" />}
      </CalcGroup>
      <CalcGroup title="Assumptions" tone="primary">
        <CalcField label="Expected return (p.a.)" value={rate} onChange={setRate} suffix="%" />
        <CalcField label="Period" value={years} onChange={setYears} suffix="years" />
        {mode !== 'swp' && <CalcField label="Inflation" value={infl} onChange={setInfl} suffix="%" hint="to show the answer in today's money" />}
      </CalcGroup>
    </>
  )

  if (mode === 'swp') {
    return (
      <CalcShell className={className} title="SWP withdrawal plan" inputs={inputs}
        results={<>
          <CalcHead icon={<ArrowDownWideNarrow />} title="Withdrawal plan" right={r.lasts ? 'Corpus survives' : 'Corpus runs out'} />
          <CalcHero label="Balance at the end" value={inrS(r.final)} note={r.lasts ? `after ${n} years of ${inr(num(wd))} a month` : `money lasts ${ym(r.depletedMonth)}`} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <CalcTile label="Total withdrawn" value={inrS(r.withdrawn)} tone={TILE.out} />
            <CalcTile label="Interest earned" value={inrS(r.totalInt)} tone={TILE.growth} />
            <CalcTile label="Corpus lasts" value={r.lasts ? 'full period' : ym(r.depletedMonth)} tone={TILE.plain} />
            <CalcTile label="Withdrawal rate" value={pct(num(amt) ? num(wd) * 12 / num(amt) * 100 : 0)} note="a year, of the corpus" tone={TILE.erode} />
          </div>
          <CalcNote tone={r.lasts ? 'good' : 'bad'}>{r.lasts ? 'Your withdrawals are sustainable — the corpus lasts the full period.' : `The corpus runs out in ${ym(r.depletedMonth)}. Lower the withdrawal or assume a higher return.`}</CalcNote>
          <div className="rounded-2xl border border-border/60 bg-card p-3 shadow-soft"><GrowthChart data={r.chart} fmtY={inrS} series={[{ name: 'Balance', key: 'value', tone: MONEY.corpus, area: true }]} /></div>
          <CalcTable
            columns={[
              { key: 'y', label: 'Year', align: 'left', fmt: yr },
              { key: 'opening', label: 'Opening', fmt: inr },
              { key: 'withdrawn', label: 'Withdrawn', fmt: inr, money: 'out' },
              { key: 'interest', label: 'Interest', fmt: inr, money: 'gain' },
              { key: 'closing', label: 'Closing', fmt: inr, cls: () => 'font-bold' },
            ]}
            rows={r.rows} footer={{ y: 'Total', withdrawn: inr(r.withdrawn), interest: inr(r.totalInt), closing: inr(r.final) }} />
        </>} />
    )
  }

  const two = mode === 'sip'
  return (
    <CalcShell className={className} title={mode === 'sip' ? 'SIP growth' : 'Lumpsum growth'} inputs={inputs}
      results={<>
        <CalcHead icon={mode === 'sip' ? <Repeat /> : <TrendingUp />} title={mode === 'sip' ? `${freq[0].toUpperCase() + freq.slice(1)} SIP growth` : 'Lumpsum growth'} right={`${r.mult.toFixed(2)}× your money`} />
        <CalcHero label={`Value after ${n} years`} value={inrS(r.fv)} note={`${inrS(deflate(r.fv))} in today's money at ${num(infl)}% inflation`} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <CalcTile label="You invest" value={inrS(r.invested)} tone={TILE.in} />
          <CalcTile label="It earns" value={inrS(r.gains)} tone={TILE.growth} />
          <CalcTile label="Wealth multiplier" value={r.mult.toFixed(2) + '×'} tone={TILE.plain} />
          <CalcTile label="Inflation takes" value={inrS(r.fv - deflate(r.fv))} tone={TILE.erode} />
        </div>
        <div className="grid gap-4 rounded-2xl border border-border/60 bg-card p-3 shadow-soft md:grid-cols-[1fr_auto] md:items-center">
          <GrowthChart data={r.chart} fmtY={inrS} series={two
            ? [{ name: 'Value', key: 'value', tone: MONEY.corpus, area: true }, { name: 'Invested', key: 'invested', tone: MONEY.in }]
            : [{ name: 'Value', key: 'value', tone: MONEY.corpus, area: true }]} />
          <div className="flex flex-col items-center gap-3 px-3">
            <Donut size={140} centerTop="Gains" centerBottom={r.fv ? Math.round(r.gains / r.fv * 100) + '%' : '0%'}
              segments={[{ value: r.invested, tone: MONEY.in }, { value: r.gains, tone: MONEY.growth }]} />
            <ChartLegend items={[{ label: 'Invested', value: inrS(r.invested), tone: MONEY.in }, { label: 'Gains', value: inrS(r.gains), tone: MONEY.growth }]} />
          </div>
        </div>
        <CalcTable
          columns={mode === 'sip' ? [
            { key: 'y', label: 'Year', align: 'left', fmt: yr },
            { key: 'invYear', label: 'Invested (yr)', fmt: inr },
            { key: 'invested', label: 'Total invested', fmt: inr },
            { key: 'value', label: 'Value', fmt: inr, cls: () => 'font-bold' },
            { key: 'gains', label: 'Gains', fmt: inr, money: 'gain' },
          ] : [
            { key: 'y', label: 'Year', align: 'left', fmt: yr },
            { key: 'opening', label: 'Opening', fmt: inr },
            { key: 'interest', label: 'Growth', fmt: inr, money: 'gain' },
            { key: 'closing', label: 'Value', fmt: inr, cls: () => 'font-bold' },
          ]}
          rows={r.rows}
          footer={mode === 'sip' ? { y: 'Maturity', invested: inr(r.invested), value: inr(r.fv), gains: inr(r.gains) } : { y: 'Total', opening: inr(r.invested), interest: inr(r.gains), closing: inr(r.fv) }} />
      </>} />
  )
}

import { useEffect, useMemo, useState } from 'react'
import { Loader2, Target } from 'lucide-react'
import { Button } from '@/components/ui'
import { CalcField, CalcGroup, CalcHead, CalcHero, CalcNote, CalcShell, CalcTable, CalcTile, TILE } from '@/components/common'
import { calcLot, useMyTradingNumbers } from '@/hooks/useCalc'
import { inr, inr2, pct, num } from '@/lib/calc/format'
import { positionSize } from '@/lib/calc/tools'

/* Position size: how many shares / lots for my capital, risk %, entry and
   stop loss. Capital and risk % come from my Trade Journal settings; a scan
   report can open it pre-filled (prefill = {entry, sl, tgt, lot, symbol}). */
export function CalcPosition({ prefill = {}, className }) {
  const mine = useMyTradingNumbers()
  const [capital, setCap] = useState('500000')
  const [risk, setRisk] = useState('2')
  const [entry, setEntry] = useState(prefill.entry || '1000')
  const [stop, setStop] = useState(prefill.sl || '970')
  const [target, setTarget] = useState(prefill.tgt || '')
  const [lot, setLot] = useState(prefill.lot || '1')
  const [symbol, setSymbol] = useState(prefill.symbol || '')
  const [lotMsg, setLotMsg] = useState('')
  const [touched, setTouched] = useState(false)

  // my journal's capital + risk %, once, unless I already typed my own
  useEffect(() => {
    if (touched) return
    if (mine.capital) setCap(String(mine.capital))
    if (mine.riskPct) setRisk(String(mine.riskPct))
  }, [mine.capital, mine.riskPct, touched])

  const r = useMemo(() => positionSize({ capital: num(capital), risk: num(risk), entry: num(entry), stop: num(stop), lot: Math.max(1, num(lot, 1)) }), [capital, risk, entry, stop, lot])
  const tg = num(target)
  const tgR = tg > 0 && r.per > 0 ? Math.abs(tg - num(entry)) / r.per : null

  async function getLot() {
    if (!symbol.trim()) return
    setLotMsg('…')
    const res = await calcLot(symbol.trim())
    if (res?.lot_size) { setLot(String(res.lot_size)); setLotMsg(`${res.symbol}: 1 lot = ${res.lot_size}`) } else setLotMsg(res?.error || 'Could not get the lot size.')
  }

  return (
    <CalcShell className={className} title="Position size"
      inputs={<>
        <CalcGroup title="Your account" tone="primary">
          <CalcField label="Account capital" value={capital} onChange={(v) => { setTouched(true); setCap(v) }} suffix="₹"
            hint={mine.capital ? 'From your Trade Journal settings' : 'Set it once in Trade Journal → Risk settings'} />
          <CalcField label="Risk per trade" value={risk} onChange={(v) => { setTouched(true); setRisk(v) }} suffix="%" hint="1–2% is the common rule" />
        </CalcGroup>
        <CalcGroup title="The trade" tone="sand">
          <div className="grid grid-cols-2 gap-3">
            <CalcField label="Entry price" value={entry} onChange={setEntry} suffix="₹" />
            <CalcField label="Stop loss" value={stop} onChange={setStop} suffix="₹" />
          </div>
          <CalcField label="Target (optional)" value={target} onChange={setTarget} suffix="₹" />
        </CalcGroup>
        <CalcGroup title="Lot size" tone="muted">
          <div className="flex items-end gap-2">
            <CalcField className="flex-1" label="F&O symbol" type="text" value={symbol} onChange={(v) => setSymbol(v.toUpperCase())} inputClassName="uppercase" />
            <Button size="sm" variant="ink" className="mb-1" onClick={getLot} disabled={lotMsg === '…'}>{lotMsg === '…' ? <Loader2 className="animate-spin" /> : 'Get lot'}</Button>
          </div>
          {lotMsg && lotMsg !== '…' && <p className="text-xs text-muted-foreground">{lotMsg}</p>}
          <CalcField label="Lot size (1 for cash shares)" value={lot} onChange={setLot} />
        </CalcGroup>
      </>}
      results={<>
        <CalcHead icon={<Target />} title="Position size" right={r.long ? 'Long (buy) setup' : 'Short (sell) setup'} />
        <CalcHero label={r.lots != null ? 'Buy this many lots' : 'Buy this many shares'}
          value={r.lots != null ? `${r.lots} lot${r.lots === 1 ? '' : 's'}` : r.qty.toLocaleString('en-IN')}
          note={r.lots != null ? `${r.qty.toLocaleString('en-IN')} quantity · ${inr(r.posVal)} position` : `${inr(r.posVal)} position · ${pct(r.deployed)} of capital`} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <CalcTile label="You may lose" value={inr(r.riskAmt)} note={`${risk}% of ${inr(num(capital))}`} tone={TILE.in} />
          <CalcTile label="Actual risk" value={inr(r.actualRisk)} note="after rounding to whole lots" tone={TILE.erode} />
          <CalcTile label="Risk per share" value={inr2(r.per)} note="entry − stop" tone={TILE.plain} />
          <CalcTile label="Capital used" value={pct(r.deployed)} note={inr(r.posVal)} tone={TILE.growth} />
        </div>
        {r.qty === 0 && <CalcNote tone="bad">At this stop loss even one {num(lot) > 1 ? 'lot' : 'share'} risks more than {inr(r.riskAmt)}. Use a closer stop, a smaller lot, or a bigger risk %.</CalcNote>}
        {r.deployed > 100 && <CalcNote tone="warn">This needs {pct(r.deployed)} of your capital — more than you have. For F&O that is fine (margin), for cash shares it is not.</CalcNote>}
        {tgR != null && <CalcNote tone={tgR >= 2 ? 'good' : 'warn'}>Your target is <b>{tgR.toFixed(2)} R</b> — {tgR >= 2 ? 'at least twice what you risk. Good trade shape.' : 'less than twice what you risk. Pro traders look for 2 R or more.'}</CalcNote>}
        <CalcTable
          columns={[
            { key: 'R', label: 'Target', align: 'left' },
            { key: 'tp', label: 'Target price', fmt: (v) => inr2(v) },
            { key: 'profit', label: 'Profit', fmt: (v) => inr(v), money: 'gain', cls: () => 'font-bold' },
            { key: 'roc', label: 'On capital', fmt: (v) => pct(v) },
          ]}
          rows={r.targets} />
        <p className="text-xs text-muted-foreground">Quantity is rounded DOWN to whole lots, so you never risk more than your rule. Charges are not included — see the Charges tab.</p>
      </>} />
  )
}

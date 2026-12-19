import { useEffect, useState } from 'react'
import { Loader2, Receipt } from 'lucide-react'
import { Button } from '@/components/ui'
import { CalcField, CalcGroup, CalcHead, CalcHero, CalcNote, CalcSelect, CalcShell, CalcTable, CalcTile, TILE } from '@/components/common'
import { calcCharges, calcMargin } from '@/hooks/useCalc'
import { inr, inr2, num } from '@/lib/calc/format'

const KINDS = [
  { v: 'delivery', l: 'Equity — delivery', instrument: 'EQ', style: 'Swing' },
  { v: 'intraday', l: 'Equity — intraday', instrument: 'EQ', style: 'Intraday' },
  { v: 'fut', l: 'Futures', instrument: 'FUT', style: 'Intraday' },
  { v: 'opt', l: 'Options', instrument: 'CE', style: 'Intraday' },
]

/* Charges & margin: the SAME Zerodha charges maths as the Trade Journal
   (server, charges.py), the net profit after charges, and the breakeven move.
   With Zerodha on, the margin for one contract comes from Zerodha itself. */
export function CalcCharges({ className }) {
  const [kind, setKind] = useState('opt')
  const [exch, setExch] = useState('NSE')
  const [side, setSide] = useState('BUY')
  const [buy, setBuy] = useState('120')
  const [sell, setSell] = useState('150')
  const [qty, setQty] = useState('75')
  const [res, setRes] = useState(null)
  const [symbol, setSymbol] = useState('')
  const [margin, setMargin] = useState(null)
  const [busy, setBusy] = useState(false)
  const k = KINDS.find((x) => x.v === kind)

  useEffect(() => {
    const t = setTimeout(async () => {
      const entry = side === 'BUY' ? buy : sell, exit = side === 'BUY' ? sell : buy
      const r = await calcCharges([{ instrument: k.instrument, side, qty: num(qty), entry: num(entry), exit: num(exit) }], k.style, exch === 'BSE' ? 'SENSEX' : '')
      setRes(r && !r.error && r.total != null ? r : { error: r?.error || r?._error || 'Could not work out the charges.' })
    }, 300)
    return () => clearTimeout(t)
  }, [kind, exch, side, buy, sell, qty]) // eslint-disable-line react-hooks/exhaustive-deps

  const gross = (num(sell) - num(buy)) * num(qty)
  const net = res?.total != null ? gross - res.total : null
  const beMove = res?.total != null && num(qty) > 0 ? res.total / num(qty) : null
  const turnover = (num(buy) + num(sell)) * num(qty)

  async function getMargin() {
    setBusy(true)
    setMargin(await calcMargin([{ symbol: symbol.trim().toUpperCase(), exchange: exch === 'BSE' ? (kind === 'delivery' || kind === 'intraday' ? 'BSE' : 'BFO') : (kind === 'delivery' || kind === 'intraday' ? 'NSE' : 'NFO'), side, qty: num(qty), product: kind === 'delivery' ? 'CNC' : kind === 'intraday' ? 'MIS' : 'NRML' }]))
    setBusy(false)
  }

  const rows = res?.total != null ? [
    { k: 'Brokerage', v: res.brokerage }, { k: 'STT / CTT', v: res.stt }, { k: 'Exchange charges', v: res.exchange },
    { k: 'SEBI fee', v: res.sebi }, { k: 'GST (18%)', v: res.gst }, { k: 'Stamp duty', v: res.stamp },
  ] : []

  return (
    <CalcShell className={className} title="Charges and margin"
      inputs={<>
        <CalcGroup title="What you trade" tone="primary">
          <CalcSelect label="Segment" value={kind} onChange={setKind} options={KINDS} />
          <div className="grid grid-cols-2 gap-2">
            <CalcSelect label="Exchange" value={exch} onChange={setExch} options={['NSE', 'BSE']} />
            <CalcSelect label="First you" value={side} onChange={setSide} options={[{ v: 'BUY', l: 'Buy' }, { v: 'SELL', l: 'Sell (short)' }]} />
          </div>
        </CalcGroup>
        <CalcGroup title="Prices" tone="sand">
          <div className="grid grid-cols-2 gap-2">
            <CalcField label="Buy price" value={buy} onChange={setBuy} suffix="₹" />
            <CalcField label="Sell price" value={sell} onChange={setSell} suffix="₹" />
          </div>
          <CalcField label="Quantity" value={qty} onChange={setQty} hint={kind === 'opt' || kind === 'fut' ? 'lots × lot size (e.g. 1 NIFTY lot = 75)' : 'number of shares'} />
        </CalcGroup>
        <CalcGroup title="Zerodha margin (optional)" tone="muted">
          <CalcField label="Trading symbol" type="text" value={symbol} onChange={(v) => setSymbol(v.toUpperCase())} inputClassName="uppercase" hint="as on Kite, e.g. NIFTY25DEC24000CE or RELIANCE" />
          <Button size="sm" variant="ink" className="w-full" onClick={getMargin} disabled={busy || !symbol.trim()}>{busy && <Loader2 className="animate-spin" />}Get margin from Zerodha</Button>
          {margin?.error && <p className="text-xs">{margin.error}</p>}
        </CalcGroup>
      </>}
      results={<>
        <CalcHead icon={<Receipt />} title="Charges for this round trip" right={`turnover ${inr(turnover)}`} />
        {res?.error && <CalcNote tone="warn">{res.error}</CalcNote>}
        {net != null && <CalcHero label="Net profit after charges" value={`${net >= 0 ? '▲ ' : '▼ '}${inr(Math.abs(net))}`} note={`Gross ${gross >= 0 ? '+' : '−'}${inr(Math.abs(gross))} − charges ${inr2(res.total)}`} />}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <CalcTile label="Total charges" value={res?.total != null ? inr2(res.total) : '—'} tone={TILE.erode} />
          <CalcTile label="Breakeven move" value={beMove != null ? inr2(beMove) : '—'} note="per share, to cover charges" tone={TILE.plain} />
          <CalcTile label="Charges of profit" value={res?.total != null && gross > 0 ? (res.total / gross * 100).toFixed(1) + '%' : '—'} tone={TILE.in} />
          <CalcTile label="Margin needed" value={margin?.total != null ? inr(margin.total) : '—'} note={margin?.total != null ? 'from Zerodha' : 'type a symbol'} tone={TILE.growth} />
        </div>
        {rows.length > 0 && <CalcTable columns={[{ key: 'k', label: 'Charge', align: 'left' }, { key: 'v', label: 'Amount', fmt: (v) => inr2(v), money: 'out' }]} rows={rows} footer={{ k: 'Total', v: inr2(res.total) }} />}
        {res?.note && <p className="text-xs text-muted-foreground">{res.note} Same maths as the Trade Journal.</p>}
      </>} />
  )
}

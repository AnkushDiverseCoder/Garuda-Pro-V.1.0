import { useEffect, useMemo, useState } from 'react'
import { Layers, Loader2, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'
import { CalcField, CalcGroup, CalcHead, CalcHero, CalcNote, CalcSelect, CalcShell, CalcTile, TILE } from '@/components/common'
import { calcMargin, useChainPremiums } from '@/hooks/useCalc'
import { useChainUnderlyings } from '@/hooks/useOptionChain'
import { inr, inr2, num } from '@/lib/calc/format'
import { STRATEGIES, payoff } from '@/lib/calc/tools'

const money = (v) => (v === Infinity ? 'Unlimited' : v === -Infinity ? 'Unlimited' : inr(v))
const signed = (v) => (v === Infinity || v === -Infinity ? 'Unlimited' : (v >= 0 ? '▲ ' : '▼ ') + inr(Math.abs(v)))

/* Profit / loss at expiry. Green above zero, red below (profit / loss). */
function PayoffChart({ pts, spot, be }) {
  if (!pts?.length) return null
  const W = 680, H = 260, pl = 64, pr = 16, pt = 16, pb = 30
  const xs = pts.map((p) => p.S), ys = pts.map((p) => p.pl)
  const x0 = Math.min(...xs), x1 = Math.max(...xs)
  let y0 = Math.min(0, ...ys), y1 = Math.max(0, ...ys)
  if (y1 - y0 < 1) { y1 += 1; y0 -= 1 }
  const pad = (y1 - y0) * 0.08
  y0 -= pad; y1 += pad
  const X = (v) => pl + (v - x0) / (x1 - x0 || 1) * (W - pl - pr)
  const Y = (v) => pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb)
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.S).toFixed(1)} ${Y(p.pl).toFixed(1)}`).join(' ')
  const area = `${line} L${X(x1).toFixed(1)} ${Y(0).toFixed(1)} L${X(x0).toFixed(1)} ${Y(0).toFixed(1)} Z`
  const zy = Y(0)
  const fmt = (v) => (Math.abs(v) >= 1e5 ? (v / 1e5).toFixed(1) + 'L' : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(1) + 'k' : Math.round(v))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
      <defs>
        <clipPath id="po-up"><rect x="0" y="0" width={W} height={zy} /></clipPath>
        <clipPath id="po-dn"><rect x="0" y={zy} width={W} height={H - zy} /></clipPath>
      </defs>
      {[0, 1, 2, 3, 4].map((i) => {
        const v = y0 + (y1 - y0) * i / 4
        return <g key={i}><line x1={pl} x2={W - pr} y1={Y(v)} y2={Y(v)} className="stroke-border" strokeDasharray="3 5" /><text x={pl - 8} y={Y(v) + 3.5} textAnchor="end" fontSize="10.5" className="fill-muted-foreground">{fmt(v)}</text></g>
      })}
      <path d={area} clipPath="url(#po-up)" className="fill-success/20" />
      <path d={area} clipPath="url(#po-dn)" className="fill-danger/20" />
      <line x1={pl} x2={W - pr} y1={zy} y2={zy} className="stroke-foreground/50" />
      <path d={line} clipPath="url(#po-up)" fill="none" className="stroke-success" strokeWidth="2.6" />
      <path d={line} clipPath="url(#po-dn)" fill="none" className="stroke-danger" strokeWidth="2.6" />
      {(be || []).map((b, i) => <g key={b}><circle cx={X(b)} cy={zy} r="4.5" className="fill-card stroke-ink" strokeWidth="2" /><text x={X(b) + (i % 2 ? 7 : -7)} y={zy + (i % 2 ? 16 : -9)} textAnchor={i % 2 ? 'start' : 'end'} fontSize="10.5" className="fill-foreground font-bold">BE {Math.round(b)}</text></g>)}
      {spot > 0 && spot >= x0 && spot <= x1 && <g><line x1={X(spot)} x2={X(spot)} y1={pt} y2={H - pb} className="stroke-primary" strokeWidth="1.5" strokeDasharray="5 4" /><text x={X(spot)} y={pt + 10} textAnchor="middle" fontSize="10.5" className="fill-foreground font-bold">spot {Math.round(spot)}</text></g>}
      {[x0, (x0 + x1) / 2, x1].map((v, i) => <text key={i} x={X(v)} y={H - 9} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fontSize="10.5" className="fill-muted-foreground">{Math.round(v)}</text>)}
    </svg>
  )
}

const blank = () => ({ side: 'BUY', type: 'CE', strike: '', premium: '', lots: '1', symbol: '' })

/* Option strategy payoff: pick a ready strategy or build legs; with Zerodha
   on, strikes and premiums come live from the Option Chain. */
export function CalcPayoff({ className }) {
  const { indices, stocks } = useChainUnderlyings()
  const [u, setU] = useState('NIFTY')
  const [expiry, setExpiry] = useState('')
  const { chain, connected, state, reload } = useChainPremiums(u, expiry)
  const [strategy, setStrategy] = useState('iron-condor')
  const [legs, setLegs] = useState([blank()])
  const [spotIn, setSpot] = useState('')
  const [lotIn, setLot] = useState('')
  const [marginRes, setMarginRes] = useState(null)
  const [busy, setBusy] = useState(false)

  const rows = chain?.rows || []
  const strikes = rows.map((r) => r.strike)
  const spot = num(spotIn) || chain?.picture?.spot || 0
  const lot = num(lotIn) || chain?.lot_size || 1

  // build the chosen strategy's legs around the at-the-money strike
  function build(v = strategy) {
    const st = STRATEGIES.find((s) => s.v === v)
    if (!st) return
    const atm = chain?.atm || (spot ? spot : 0)
    let i0 = strikes.length ? strikes.reduce((b, s, i) => (Math.abs(s - atm) < Math.abs(strikes[b] - atm) ? i : b), 0) : -1
    const step = strikes.length > 1 ? strikes[1] - strikes[0] : (spot > 5000 ? 50 : 10)
    setLegs(st.legs.map(([side, type, off]) => {
      if (i0 >= 0) {
        const r = rows[Math.max(0, Math.min(rows.length - 1, i0 + off))]
        const leg = r?.[type] || {}
        return { side, type, strike: String(r.strike), premium: leg.ltp != null ? String(leg.ltp) : '', lots: '1', symbol: leg.symbol || '' }
      }
      const base = Math.round((atm || 0) / step) * step
      return { side, type, strike: base ? String(base + off * step) : '', premium: '', lots: '1', symbol: '' }
    }))
    setMarginRes(null)
  }
  useEffect(() => { if (chain) build() }, [chain?.expiry, chain?.underlying]) // eslint-disable-line react-hooks/exhaustive-deps
  // typed by hand (no Zerodha): lay out the chosen strategy once a spot is known
  useEffect(() => { if (!chain && spot > 0 && legs.every((l) => !l.premium)) build() }, [spot]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (i, k, v) => setLegs((L) => L.map((l, j) => {
    if (j !== i) return l
    const n = { ...l, [k]: v }
    if ((k === 'strike' || k === 'type') && rows.length && n.type !== 'FUT') {
      const r = rows.find((x) => x.strike === num(n.strike))
      const leg = r?.[n.type]
      if (leg) { n.premium = leg.ltp != null ? String(leg.ltp) : n.premium; n.symbol = leg.symbol || '' }
    }
    return n
  }))

  const L = legs.map((l) => ({ side: l.side, type: l.type, strike: num(l.strike), premium: num(l.premium), lots: num(l.lots) }))
  const r = useMemo(() => payoff(L, lot, spot), [JSON.stringify(L), lot, spot]) // eslint-disable-line react-hooks/exhaustive-deps

  async function getMargin() {
    setBusy(true)
    const res = await calcMargin(legs.filter((l) => l.symbol).map((l) => ({ symbol: l.symbol, exchange: u === 'SENSEX' ? 'BFO' : 'NFO', side: l.side, qty: num(l.lots) * lot })))
    setMarginRes(res); setBusy(false)
  }

  const under = [...indices.map((x) => ({ v: x.id, l: x.label })), ...stocks.map((s) => ({ v: s, l: s }))]
  return (
    <CalcShell className={className} title="Option strategy payoff"
      inputs={<>
        <CalcGroup title="Underlying" tone="primary">
          {connected ? (
            <div className="grid grid-cols-2 gap-2">
              <CalcSelect label="Index / stock" value={u} onChange={(v) => { setU(v); setExpiry('') }} options={under.length ? under : [{ v: 'NIFTY', l: 'NIFTY 50' }]} />
              <CalcSelect label="Expiry" value={expiry || chain?.expiry || ''} onChange={setExpiry} options={(chain?.expiries || []).map((e) => ({ v: e, l: e }))} />
            </div>
          ) : <CalcNote tone="info">Zerodha is not connected — type the strikes and premiums yourself. Connect Kite in Settings to fill them in live.</CalcNote>}
          <div className="grid grid-cols-2 gap-2">
            <CalcField label="Spot" value={spotIn || (chain?.picture?.spot ?? '')} onChange={setSpot} />
            <CalcField label="Lot size" value={lotIn || (chain?.lot_size ?? '')} onChange={setLot} />
          </div>
          {connected && <Button size="sm" variant="outline" className="w-full" onClick={() => { setSpot(''); setLot(''); reload() }} disabled={state === 'loading'}>{state === 'loading' ? <Loader2 className="animate-spin" /> : <RefreshCw />}Refresh live premiums</Button>}
        </CalcGroup>
        <CalcGroup title="Strategy" tone="sand">
          <CalcSelect value={strategy} onChange={(v) => { setStrategy(v); build(v) }} options={STRATEGIES.map((s) => ({ v: s.v, l: s.l }))} />
          <div className="space-y-2">
            {legs.map((l, i) => (
              <div key={i} className={cn('rounded-xl border-l-4 p-2', l.side === 'SELL' ? 'border-l-danger bg-danger-soft/50' : 'border-l-success bg-success-soft/50')}>
                <div className="mb-1.5 flex items-center gap-1.5">
                  <button type="button" onClick={() => set(i, 'side', l.side === 'BUY' ? 'SELL' : 'BUY')}
                    className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold text-white', l.side === 'SELL' ? 'bg-danger' : 'bg-success')}>{l.side}</button>
                  <select value={l.type} onChange={(e) => set(i, 'type', e.target.value)} className="h-7 rounded-full border border-input bg-card px-2 text-xs font-bold">
                    <option>CE</option><option>PE</option><option>FUT</option>
                  </select>
                  <span className="ml-auto truncate text-[10px] text-muted-foreground">{l.symbol}</span>
                  <Button size="icon-sm" variant="ghost" onClick={() => setLegs((x) => x.filter((_, j) => j !== i))} aria-label="Remove leg"><Trash2 /></Button>
                </div>
                <div className="mb-0.5 grid grid-cols-[1fr_1fr_3.5rem] gap-1.5 px-1 text-[10px] font-semibold text-muted-foreground">
                  <span>{l.type === 'FUT' ? '' : 'Strike'}</span><span>{l.type === 'FUT' ? 'Futures price' : 'Premium ₹'}</span><span>Lots</span>
                </div>
                <div className="grid grid-cols-[1fr_1fr_3.5rem] gap-1.5">
                  {l.type !== 'FUT' && (strikes.length
                    ? <select value={l.strike} onChange={(e) => set(i, 'strike', e.target.value)} className="h-10 min-w-0 rounded-xl border border-input bg-card px-2 text-sm font-semibold">{!strikes.includes(num(l.strike)) && <option value={l.strike}>{l.strike || 'Strike'}</option>}{strikes.map((s) => <option key={s} value={s}>{s}</option>)}</select>
                    : <CalcField value={l.strike} onChange={(v) => set(i, 'strike', v)} inputClassName="px-2" />)}
                  <CalcField value={l.premium} onChange={(v) => set(i, 'premium', v)} className={l.type === 'FUT' ? 'col-span-2' : ''} inputClassName="px-2" />
                  <CalcField value={l.lots} onChange={(v) => set(i, 'lots', v)} inputClassName="px-2 text-center" />
                </div>
              </div>
            ))}
            <Button size="sm" variant="soft" className="w-full" onClick={() => setLegs((x) => [...x, blank()])}><Plus />Add leg</Button>
          </div>
        </CalcGroup>
      </>}
      results={!r ? <CalcNote tone="info">Add at least one leg with a strike and a premium.</CalcNote> : <>
        <CalcHead icon={<Layers />} title={`${STRATEGIES.find((s) => s.v === strategy)?.l || 'My strategy'} — at expiry`} right={`${legs.length} leg${legs.length === 1 ? '' : 's'} · lot ${lot}`} />
        <CalcHero label={r.net >= 0 ? 'Premium you receive' : 'Premium you pay'} value={inr(Math.abs(r.net))}
          note={r.atSpot != null ? `If it expires at today's spot: ${signed(r.atSpot)}` : ''} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <CalcTile label="Max profit" value={money(r.maxP)} tone="bg-success-soft" />
          <CalcTile label="Max loss" value={money(r.maxL === -Infinity ? r.maxL : Math.abs(r.maxL))} tone="bg-danger-soft" />
          <CalcTile label="Breakeven" value={r.be.length ? r.be.map((b) => Math.round(b)).join(' / ') : '—'} tone={TILE.plain} />
          <CalcTile label="Reward : risk" value={r.rr != null ? r.rr.toFixed(2) + ' : 1' : '—'} tone={TILE.growth} />
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-3 shadow-soft"><PayoffChart pts={r.pts} spot={spot} be={r.be} /></div>
        {(r.maxL === -Infinity) && <CalcNote tone="bad">The loss is <b>unlimited</b> on one side. Add a bought option further out (a hedge) to cap it.</CalcNote>}
        {connected && legs.some((l) => l.symbol) && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-sand-soft/60 px-4 py-3">
            <Button size="sm" variant="ink" onClick={getMargin} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : null}Zerodha margin needed</Button>
            {marginRes?.error && <span className="text-sm">{marginRes.error}</span>}
            {marginRes?.total != null && <span className="text-sm"><b className="text-base">{inr(marginRes.total)}</b> needed · {inr(marginRes.hedge_benefit)} saved by the hedge (without it {inr(marginRes.without_hedge)})</span>}
          </div>
        )}
        <p className="text-xs text-muted-foreground">Payoff is at expiry, before charges. Premiums are last traded prices{chain ? ` (${chain.as_of || 'live'})` : ''}; per-share figures × lot × lots. {inr2(1)} move = {inr(lot)} per lot.</p>
      </>} />
  )
}

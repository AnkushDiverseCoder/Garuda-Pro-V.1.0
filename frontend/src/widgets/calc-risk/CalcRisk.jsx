import { useMemo, useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui'
import { CalcField, CalcGroup, CalcHead, CalcHero, CalcNote, CalcShell, CalcTable, CalcTile, TILE } from '@/components/common'
import { useMyTradingNumbers } from '@/hooks/useCalc'
import { inr, pct, num } from '@/lib/calc/format'
import { riskQuality } from '@/lib/calc/tools'

/* Risk & win rate: reward-to-risk, the win rate you need to break even, and
   what 100 trades like this make. Can use my REAL win rate from the journal. */
export function CalcRisk({ className }) {
  const mine = useMyTradingNumbers()
  const [entry, setEntry] = useState('1000')
  const [stop, setStop] = useState('970')
  const [target, setTgt] = useState('1075')
  const [winRate, setWin] = useState('50')
  const [qty, setQty] = useState('100')
  const [trades, setTrades] = useState('100')
  const r = useMemo(() => riskQuality({ entry: num(entry), stop: num(stop), target: num(target), winRate: num(winRate), qty: num(qty), trades: Math.max(1, num(trades, 1)) }), [entry, stop, target, winRate, qty, trades])
  const edge = r.wr >= r.be

  return (
    <CalcShell className={className} title="Risk and win rate"
      inputs={<>
        <CalcGroup title="The trade" tone="sand">
          <div className="grid grid-cols-3 gap-2">
            <CalcField label="Entry" value={entry} onChange={setEntry} />
            <CalcField label="Stop" value={stop} onChange={setStop} />
            <CalcField label="Target" value={target} onChange={setTgt} />
          </div>
          <CalcField label="Quantity per trade" value={qty} onChange={setQty} />
        </CalcGroup>
        <CalcGroup title="Your record" tone="primary">
          <CalcField label="Your win rate" value={winRate} onChange={setWin} suffix="%" hint="how often trades hit target" />
          {mine.winRate != null && (
            <Button size="sm" variant="soft" className="w-full" onClick={() => setWin(String(mine.winRate))}>
              Use my real win rate: {mine.winRate}% ({mine.closed} closed trades)
            </Button>
          )}
          <CalcField label="Number of trades" value={trades} onChange={setTrades} hint="to see the result over a series" />
        </CalcGroup>
      </>}
      results={<>
        <CalcHead icon={<ShieldAlert />} title="Trade quality" right={`${r.rr.toFixed(2)} : 1 reward to risk`} />
        <CalcHero label={`${r.n} trades like this`} value={`${r.netP >= 0 ? '▲ ' : '▼ '}${inr(Math.abs(r.netP))}`}
          note={`${r.wins} wins × ${inr(r.reward)} − ${r.losses} losses × ${inr(r.risk)}`} />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <CalcTile label="Risk per trade" value={inr(r.risk)} tone={TILE.in} />
          <CalcTile label="Reward per trade" value={inr(r.reward)} tone={TILE.growth} />
          <CalcTile label="Break-even win rate" value={pct(r.be)} note="you need at least this" tone={TILE.plain} />
          <CalcTile label="Expectancy" value={inr(r.exp)} note="average per trade" tone={TILE.out} />
        </div>
        <CalcNote tone={edge ? 'good' : 'bad'}>
          {edge
            ? <>With a <b>{pct(r.wr)}</b> win rate you are above the <b>{pct(r.be)}</b> you need — this trade shape makes money over time.</>
            : <>You need to win at least <b>{pct(r.be)}</b> of trades with this shape; at <b>{pct(r.wr)}</b> it loses money over time. Widen the target or tighten the stop.</>}
        </CalcNote>
        {r.kelly > 0 && <CalcNote tone="info">Kelly says up to <b>{pct(r.kelly)}</b> of capital per trade — pros use a quarter of that at most. Your 1–2% rule is safer.</CalcNote>}
        <CalcTable
          columns={[
            { key: 'k', label: 'Outcome', align: 'left' },
            { key: 'count', label: 'Trades' },
            { key: 'amt', label: 'Amount', fmt: (v, row) => (row.pos ? '+' : row.neg ? '−' : '') + inr(Math.abs(v)), cls: (row) => (row.pos ? 'text-success font-bold' : row.neg ? 'text-danger font-bold' : 'font-bold') },
          ]}
          rows={[
            { k: 'Winning trades', count: r.wins, amt: r.grossWin, pos: true },
            { k: 'Losing trades', count: r.losses, amt: r.grossLoss, neg: true },
            { k: 'Net result', count: r.n, amt: r.netP, pos: r.netP > 0, neg: r.netP < 0 },
          ]} />
      </>} />
  )
}

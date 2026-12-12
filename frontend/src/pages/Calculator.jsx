import { useSearchParams } from 'react-router-dom'
import { ArrowDownWideNarrow, Coins, Landmark, Layers, PiggyBank, Receipt, Repeat, ShieldAlert, Sparkles, Target, TrendingDown, TrendingUp, Waypoints } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CalcCharges, CalcEmi, CalcGrowth, CalcLadder, CalcPayoff, CalcPivots, CalcPosition, CalcRecovery, CalcRisk, CalcSmartInvest, CalcSmartTrading } from '@/widgets'

/* Calculator (owner approved 12 Dec 2026): trading tools + money planning.
   Each calculator is its own widget; this page only lists them.
   URL: ?t=<id>  (a scan report opens ?t=size&entry=&sl=&tgt=&lot=&symbol=) */
const GROUPS = [
  { id: 'trading', label: 'Trading tools', tone: 'bg-primary-soft', tools: [
    { id: 'size', label: 'Position size', icon: Target, note: 'how many lots for my risk' },
    { id: 'risk', label: 'Risk & win rate', icon: ShieldAlert, note: 'does this trade shape pay?' },
    { id: 'payoff', label: 'Option payoff', icon: Layers, note: 'multi-leg strategy at expiry' },
    { id: 'charges', label: 'Charges & margin', icon: Receipt, note: 'Zerodha charges, net P/L' },
    { id: 'pivots', label: 'Pivot & Fibonacci', icon: Waypoints, note: 'today\'s levels' },
    { id: 'recovery', label: 'Loss recovery', icon: TrendingDown, note: 'what a loss needs back' },
  ] },
  { id: 'money', label: 'Money planning', tone: 'bg-coral-soft', tools: [
    { id: 'smart', label: 'Smart Invest', icon: Sparkles, note: 'every kind of plan, or a goal', star: true },
    { id: 'trading-plan', label: 'Smart Trading', icon: TrendingUp, note: 'trade, take out, invest the rest' },
    { id: 'ladder', label: 'Zero to Hero Ladder', icon: Coins, note: 'X × day number savings' },
    { id: 'sip', label: 'SIP', icon: Repeat, note: 'with yearly step-up' },
    { id: 'lumpsum', label: 'Lumpsum', icon: PiggyBank, note: 'one-time investment' },
    { id: 'swp', label: 'SWP', icon: ArrowDownWideNarrow, note: 'monthly withdrawal' },
    { id: 'emi', label: 'Loan EMI', icon: Landmark, note: 'with prepayments' },
  ] },
]
const ALL = GROUPS.flatMap((g) => g.tools.map((t) => ({ ...t, group: g.id })))

export default function Calculator() {
  const [params, setParams] = useSearchParams()
  const tool = ALL.find((t) => t.id === params.get('t')) || ALL.find((t) => t.id === 'smart')
  const group = GROUPS.find((g) => g.id === tool.group)
  const go = (t) => setParams({ t }, { replace: true })
  const prefill = { entry: params.get('entry') || '', sl: params.get('sl') || '', tgt: params.get('tgt') || '', lot: params.get('lot') || '', symbol: params.get('symbol') || '' }

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-80">
          <h1 className="text-2xl font-semibold tracking-tight">Calculator</h1>
          <p className="text-sm text-muted-foreground">Size a trade, check its payoff and charges, find today's levels — and plan your money with Smart Invest, Smart Trading and the Zero to Hero Ladder.</p>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
          {GROUPS.map((g) => (
            <button key={g.id} type="button" onClick={() => go(g.id === 'money' ? 'smart' : 'size')}
              className={cn('rounded-full px-4 py-2 text-sm font-bold transition-colors', group.id === g.id ? 'bg-ink text-ink-foreground shadow-soft' : 'text-muted-foreground hover:text-foreground')}>{g.label}</button>
          ))}
        </div>
      </div>

      <div className={cn('grid grid-cols-2 gap-2 rounded-2xl p-2 sm:grid-cols-3 lg:grid-cols-6', group.tone, group.tools.length > 6 && 'lg:grid-cols-7')}>
        {group.tools.map((t) => {
          const Icon = t.icon, on = t.id === tool.id
          return (
            <button key={t.id} type="button" onClick={() => go(t.id)}
              className={cn('flex min-w-0 items-start gap-2 rounded-xl px-3 py-2.5 text-left transition-colors', on ? 'bg-card shadow-soft ring-2 ring-ink' : 'bg-card/50 hover:bg-card')}>
              <Icon className={cn('mt-0.5 size-4 shrink-0', on && 'text-coral')} />
              <span className="min-w-0">
                <span className="flex items-center gap-1 truncate text-sm font-bold">{t.label}{t.star && <span className="rounded-full bg-primary px-1.5 text-[9px] font-bold uppercase text-primary-foreground">best</span>}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{t.note}</span>
              </span>
            </button>
          )
        })}
      </div>

      {tool.id === 'size' && <CalcPosition key={JSON.stringify(prefill)} prefill={prefill} />}
      {tool.id === 'risk' && <CalcRisk />}
      {tool.id === 'payoff' && <CalcPayoff />}
      {tool.id === 'charges' && <CalcCharges />}
      {tool.id === 'pivots' && <CalcPivots />}
      {tool.id === 'recovery' && <CalcRecovery />}
      {tool.id === 'smart' && <CalcSmartInvest />}
      {tool.id === 'trading-plan' && <CalcSmartTrading />}
      {tool.id === 'ladder' && <CalcLadder />}
      {(tool.id === 'sip' || tool.id === 'lumpsum' || tool.id === 'swp') && <CalcGrowth key={tool.id} mode={tool.id} />}
      {tool.id === 'emi' && <CalcEmi />}
    </div>
  )
}

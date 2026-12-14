import { Banknote, PiggyBank, Repeat, Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, MoveChip, Skeleton } from '@/components/ui'
import { usePortfolio, rupees } from '@/hooks/usePortfolio'

function Tile({ icon, label, value, sub, className }) {
  return (
    <Card className={cn('flex min-w-0 flex-col gap-2 p-3.5 sm:p-5', className)}>
      <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground [&_svg]:size-4">{icon}{label}</span>
      <span className="text-xl font-bold tracking-tight tabular-nums sm:text-2xl">{value}</span>
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </Card>
  )
}

/* My Zerodha — the top: current value, invested, profit, today, cash, SIP. */
export function ZerodhaSummary({ className }) {
  const { totals: t, user, brokerId, asOf, state, broker } = usePortfolio()
  if (!t) return state === 'loading' ? <Skeleton className={cn('h-44 w-full rounded-3xl', className)} /> : null
  return (
    <div className={cn('grid gap-4 lg:grid-cols-12 lg:gap-5 2xl:gap-6', className)}>
      <Card tone="dark" className="relative overflow-hidden p-5 sm:p-6 lg:col-span-5 min-[1800px]:col-span-4">
        <p className="text-xs uppercase tracking-wide opacity-70">{user || 'Your account'}{brokerId ? ` · ${brokerId}` : ''}</p>
        <p className="mt-3 text-sm opacity-80">Current value (holdings + mutual funds)</p>
        <p className="text-4xl font-bold tracking-tight tabular-nums sm:text-5xl">{rupees(t.value)}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <MoveChip value={t.pnl}>{rupees(t.pnl)} ({t.pnl_pct > 0 ? '+' : ''}{t.pnl_pct.toFixed(2)}%)</MoveChip>
          <span className="opacity-70">total profit / loss</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <MoveChip value={t.day_pnl}>{rupees(t.day_pnl)} ({t.day_pct > 0 ? '+' : ''}{t.day_pct.toFixed(2)}%)</MoveChip>
          <span className="opacity-70">today (holdings)</span>
        </div>
        <div className="mt-5 flex h-2 overflow-hidden rounded-full bg-white/15" aria-hidden>
          <div className="bg-primary" style={{ width: `${t.value ? (t.stocks_value / t.value) * 100 : 0}%` }} />
          <div className="bg-coral" style={{ width: `${t.value ? (t.mf_value / t.value) * 100 : 0}%` }} />
        </div>
        <div className="mt-2 flex flex-wrap gap-4 text-xs opacity-80">
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-primary" />Holdings {rupees(t.stocks_value, { short: true })}</span>
          <span className="flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-coral" />Mutual funds {rupees(t.mf_value, { short: true })}</span>
        </div>
        <p className="mt-4 text-[11px] opacity-60">Live from your {broker} account · {asOf}</p>
      </Card>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-7 lg:gap-5 2xl:gap-6 min-[1800px]:col-span-8 min-[1800px]:grid-cols-4">
        <Tile icon={<PiggyBank />} label="Invested" value={rupees(t.invested)}
          sub={`Holdings ${rupees(t.stocks_invested, { short: true })} · Funds ${rupees(t.mf_invested, { short: true })}`} />
        <Tile icon={<Wallet />} label={`Cash in ${broker}`} value={rupees(t.cash)} sub={`Trading margin ${rupees(t.margin, { short: true })} (cash + ${rupees(t.pledge_margin, { short: true })} from pledged holdings)`} />
        <Tile icon={<Banknote />} label={`Net worth in ${broker}`} value={rupees(t.net_worth)} sub={t.mtf_loan ? `Holdings + funds + cash − ${rupees(t.mtf_loan, { short: true })} MTF funding` : 'Holdings + mutual funds + cash'} />
        {t.monthly_sip > 0
          ? <Tile icon={<Repeat />} label="Monthly SIP" value={rupees(t.monthly_sip)} sub={`${t.count_stocks} holdings · ${t.count_funds} funds`} />
          : <Tile icon={<Repeat />} label="Mutual funds" value={rupees(t.mf_value)} sub={`${t.count_funds} funds · no running SIP`} />}
      </div>
    </div>
  )
}

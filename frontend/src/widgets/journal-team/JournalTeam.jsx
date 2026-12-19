import { ArrowUpRight, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, MoveChip } from '@/components/ui'
import { compactInr, inr, plPill, plTone, when } from '@/lib/journal'

function Spark({ pts }) {
  if (!pts || pts.length < 2) return <span className="text-[11px] text-muted-foreground">—</span>
  const W = 110, H = 30, lo = Math.min(0, ...pts), hi = Math.max(0, ...pts)
  const d = pts.map((v, i) => `${i ? 'L' : 'M'}${((i / (pts.length - 1)) * W).toFixed(1)},${(H - ((v - lo) / ((hi - lo) || 1)) * H).toFixed(1)}`).join(' ')
  return <svg viewBox={`0 0 ${W} ${H}`} className="h-8 w-28"><path d={d} fill="none" strokeWidth="2" className={pts[pts.length - 1] >= 0 ? 'stroke-success' : 'stroke-danger'} /></svg>
}

/* Admin Team view: every member's journal numbers for the period, best
   first. onOpen(member) opens that member's journal (read only). */
export function JournalTeam({ members, total, period, onOpen, className }) {
  return (
    <div className={cn('space-y-4 lg:space-y-5', className)}>
      <section className="rounded-2xl bg-hero p-5 text-hero-foreground shadow-lift sm:p-6">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary"><Users className="size-4" />Team journal · {period}</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {[['Members', total?.members ?? 0], ['Closed trades', total?.trades ?? 0], ['Team net P&L', inr(Math.abs(total?.net_pl || 0)), total?.net_pl ?? 0],
            ['Mistakes cost', inr(-(total?.mistakes_cost || 0))], ['Over risk limit', total?.risk_breaches ?? 0]].map(([k, v, move]) => (
            <div key={k} className="rounded-xl bg-white/10 px-3 py-2.5"><p className="text-[11px] opacity-80">{k}</p>
              {move != null
                ? <p className="mt-0.5"><MoveChip value={move} className="px-2.5 py-1 text-base">{move === 0 ? v : `${move > 0 ? 'Profit' : 'Loss'} ${v}`}</MoveChip></p>
                : <p className="text-xl font-bold tabular-nums">{v}</p>}
            </div>
          ))}
        </div>
      </section>
      <div className="overflow-x-auto rounded-2xl border border-border/60 bg-card shadow-soft">
        <table className="w-full min-w-[1000px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted-foreground [&>th]:px-3 [&>th]:py-3 [&>th]:font-semibold">
              <th>#</th><th>Member</th><th className="text-right">Trades</th><th className="text-right">Win rate</th><th className="text-right">Net P&L</th><th>Curve</th>
              <th className="text-right">Profit factor</th><th className="text-right">Avg R</th><th className="text-right">Drawdown</th><th className="text-right">Mistakes cost</th><th className="text-right">Over limit</th><th>Followed scans</th><th>Last trade</th><th />
            </tr>
          </thead>
          <tbody>
            {members.map((m, i) => (
              <tr key={m.id} className="border-b border-border/50 [&>td]:px-3 [&>td]:py-3">
                <td className="text-muted-foreground">{i + 1}</td>
                <td><p className="font-semibold">{m.name}</p><p className="text-[11px] text-muted-foreground">{m.id}{m.role === 'admin' && m.id !== 'admin' ? ' · admin' : ''}{m.open ? ` · ${m.open} open` : ''}</p></td>
                <td className="text-right tabular-nums">{m.trades}</td>
                <td className="text-right tabular-nums">{m.trades ? `${m.win_rate}%` : '—'}</td>
                <td className="text-right font-bold tabular-nums">{m.trades ? <span className={plPill(m.net_pl)}>{inr(m.net_pl, { sign: true })}</span> : '—'}</td>
                <td><Spark pts={m.curve} /></td>
                <td className="text-right tabular-nums">{m.profit_factor ?? '—'}</td>
                <td className={cn('text-right tabular-nums', plTone(m.avg_r))}>{m.avg_r != null ? `${m.avg_r > 0 ? '+' : ''}${m.avg_r}R` : '—'}</td>
                <td className="text-right tabular-nums">{m.max_drawdown ? compactInr(-m.max_drawdown) : '—'}</td>
                <td className="text-right font-semibold tabular-nums">{m.mistakes_cost ? <span className={plPill(-m.mistakes_cost)}>{compactInr(-m.mistakes_cost)}</span> : '—'}</td>
                <td className={cn('text-right tabular-nums', m.risk_breaches ? 'font-semibold text-danger' : '')}>{m.risk_breaches || '—'}</td>
                <td className="text-xs">{m.followed_scan ? <>{m.followed_scan.trades} · <span className={plTone(m.followed_scan.net_pl)}>{compactInr(m.followed_scan.net_pl)}</span></> : '—'}</td>
                <td className="text-xs text-muted-foreground">{when(m.last_trade)}</td>
                <td className="text-right"><Button size="sm" variant="outline" onClick={() => onOpen?.(m)}>Open<ArrowUpRight /></Button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

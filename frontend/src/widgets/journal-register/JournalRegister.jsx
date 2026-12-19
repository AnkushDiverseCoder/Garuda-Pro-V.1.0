import { cn } from '@/lib/utils'
import { inr, num, plPill, when } from '@/lib/journal'

/* Compact trade register for the monthly journal PDF (fits A4 portrait):
   one line per trade with legs, risk, P&L, R and tags. */
export function JournalRegister({ trades, title = 'Trade register', className }) {
  return (
    <section className={cn('rounded-2xl border border-border/60 bg-card p-4', className)}>
      <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title} · {trades?.length || 0} trades</h3>
      <table className="w-full text-[10px]">
        <thead>
          <tr className="border-b border-border text-left text-muted-foreground [&>th]:py-1 [&>th]:pr-2 [&>th]:font-semibold">
            <th>Date</th><th>Trade</th><th>Legs</th><th className="text-right">Risk</th><th className="text-right">Net P&L</th><th className="text-right">R</th><th>Tags</th>
          </tr>
        </thead>
        <tbody>
          {(trades || []).map((t) => (
            <tr key={t.id} className="border-b border-border/40 align-top [&>td]:py-1 [&>td]:pr-2">
              <td className="whitespace-nowrap">{when(t.entry_at)}</td>
              <td><b>{t.underlying}</b><br /><span className="text-muted-foreground">{t.style}{t.strategy ? ` · ${t.strategy}` : ''}</span></td>
              <td>{t.legs.map((l, i) => (
                <span key={i} className="block"><b className={l.side === 'SELL' ? 'text-danger' : 'text-success'}>{l.side}</b> {num(l.qty, 0)} {l.symbol} {num(l.entry)}{l.exit != null ? ` → ${num(l.exit)}` : ''}</span>
              ))}</td>
              <td className="text-right tabular-nums">{t.risk_inr ? inr(t.risk_inr) : '—'}</td>
              <td className="text-right font-bold tabular-nums">{t.net_pl != null ? <span className={plPill(t.net_pl)}>{inr(t.net_pl, { sign: true })}</span> : 'open'}</td>
              <td className="text-right tabular-nums">{t.r_multiple != null ? `${t.r_multiple}R` : '—'}</td>
              <td>{[t.emotion, ...t.mistakes].filter(Boolean).join(', ') || '—'}{t.scan ? ` · ${t.scan_followed === 'changed' ? 'changed scan' : 'followed scan'}` : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

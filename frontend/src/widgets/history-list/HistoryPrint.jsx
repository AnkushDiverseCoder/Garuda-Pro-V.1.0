import { cn } from '@/lib/utils'
import { isTrade, outcome, rupees, SummaryTiles } from './parts'

const tone = (v) => (v > 0 ? 'text-success' : v < 0 ? 'text-danger' : '')
const LABEL = { win: 'Won', loss: 'Lost', wait: 'Waiting for the evening check' }
const keep = { breakAfter: 'avoid' }               // a day's heading never sits alone at the foot of a page

/* Scan History on paper: the same scans, filters and totals as the screen.
   Props: days [{date, rows, pnl, checked}], count, sum, month, filters [text]. */
export function HistoryPrint({ days = [], count = 0, sum, month, filters = [] }) {
  const both = days.some((g) => g.rows.some((r) => outcome(r).plain))
  return (
    <article className="space-y-5 text-sm">
      <section className="rounded-2xl bg-hero p-6 text-hero-foreground">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Garuda Pro · Options and stock scans</p>
        <h1 className="mt-1 text-3xl font-bold">Scan History</h1>
        <p className="mt-1 opacity-80">{filters.join(' · ')}</p>
        <p className="mt-1 text-xs opacity-60">Prepared {new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
      </section>
      <SummaryTiles count={count} month={month} sum={sum} className="avoid-break grid-cols-3" />
      <table className="w-full text-xs [&_td]:py-1.5 [&_th]:pr-2">
        <thead><tr className="text-left text-muted-foreground">
          <th className="py-1.5 pl-2">Time</th><th>Scan</th><th>Instrument</th><th>Decision</th><th>Spot</th><th>Run by</th><th>Result</th><th className="pr-2 text-right">P&amp;L</th>
        </tr></thead>
        {days.map((g) => (
          <tbody key={g.date}>
            <tr className="bg-sand-soft" style={keep}>
              <td colSpan={6} className="pl-2"><b>{g.date}</b> <span className="text-muted-foreground">· {g.rows.length} scan{g.rows.length > 1 ? 's' : ''}</span></td>
              <td colSpan={2} className={cn('pr-2 text-right font-bold tabular-nums', tone(g.pnl))}>{g.checked > 0 ? `Day ${rupees(g.pnl)}` : ''}</td>
            </tr>
            {g.rows.map((r) => {
              const m = r.meta || {}
              const d = String(m.decision || '')
              const p = m.probs && m.best ? m.probs[m.best] : null
              const o = outcome(r)
              const done = o.k === 'win' || o.k === 'loss'
              return (
                <tr key={r.id} className="border-b border-border align-top">
                  <td className="whitespace-nowrap pl-2 pr-2 font-semibold tabular-nums">{r.time}</td>
                  <td className="pr-2">{m.side === 'selling' ? 'Selling' : m.side === 'buying' ? 'Buying' : r.scan_name}</td>
                  <td className="pr-2 font-semibold">{r.title}</td>
                  <td className="whitespace-nowrap pr-2"><span className={isTrade(d) ? 'font-bold' : 'text-muted-foreground'}>{d || '—'}</span>{p != null && <span className="text-muted-foreground"> {p}%</span>}</td>
                  <td className="pr-2 tabular-nums">{m.spot != null ? Number(m.spot).toLocaleString('en-IN') : '—'}</td>
                  <td className="pr-2">{r.user_name}</td>
                  <td className="pr-2">
                    <b className={o.k === 'win' ? 'text-success' : o.k === 'loss' ? 'text-danger' : 'font-normal text-muted-foreground'}>{LABEL[o.k] || o.label}</b>{done && o.how ? ` · ${o.how}` : ''}
                    {o.plain && <span className="block text-muted-foreground">Without the safety exit: {o.plain.how}, <b className={cn('whitespace-nowrap', tone(o.plain.pnl_inr))}>{rupees(o.plain.pnl_inr)}</b></span>}
                  </td>
                  <td className={cn('whitespace-nowrap pr-2 text-right font-bold tabular-nums', tone(o.pnl))}>{done && o.pnl != null ? rupees(o.pnl) : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        ))}
      </table>
      <p className="avoid-break text-xs text-muted-foreground">
        Results are checked each evening on real prices, before brokerage and taxes. Hit ratio is won ÷ (won + lost).
        {both && ' "Without the safety exit" shows what the trade would have made with only its stop loss, target and time exit; it is not part of the totals.'}
      </p>
    </article>
  )
}

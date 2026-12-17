import { Link } from 'react-router-dom'
import { ArrowUpRight, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton } from '@/components/ui'
import { PersonPicker } from '@/components/common'
import { useScanBoard } from '@/hooks/useScanBoard'

const rs = (v) => (v == null ? '—' : `${v < 0 ? '−' : v > 0 ? '+' : ''}₹${Math.abs(Math.round(v)).toLocaleString('en-IN')}`)

/* This month's scan results for ONE person (owner, 17 Dec 2026: the person
   looking by default; the picker shows a teammate or the whole team — the
   same pick as Today's scans): scans, trades, won / lost,
   hit ratio and net P&L (before charges), filled in each evening at 3:45 pm.
   `analysisLink` adds the Admin's link to Scan Analysis. */
export function ScanMonth({ analysisLink = false, className }) {
  const { month: m, state, people, member, setMember } = useScanBoard()
  const person = people.find((p) => p.id === member)
  const whose = member === 'all' ? 'whole team' : person ? person.name : 'your scans'
  const n = (m?.won || 0) + (m?.lost || 0)
  return (
    <Card className={cn('p-5 sm:p-6', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-semibold"><Trophy className="size-5" />Scan results</h3>
          <p className="mt-1 text-xs text-muted-foreground">{m?.label || 'This month'} · {whose} · checked on real prices</p>
        </div>
        <PersonPicker people={people} value={member} onChange={setMember} />
        {analysisLink && <Link to="/app/history/analysis" className="flex items-center gap-1 text-xs font-semibold hover:underline">Analysis<ArrowUpRight className="size-3.5" /></Link>}
      </div>
      {!m && state === 'loading' ? <Skeleton className="mt-4 h-40 w-full rounded-xl" /> : (
        <>
          <div className="mt-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] text-muted-foreground">Hit ratio</p>
              <p className="text-4xl font-bold tabular-nums">{m?.hit_ratio != null ? `${m.hit_ratio}%` : '—'}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-muted-foreground">Net P&amp;L (before charges)</p>
              <p className={cn('text-2xl font-bold tabular-nums', m?.net_inr > 0 && 'text-success', m?.net_inr < 0 && 'text-danger')}>{n ? rs(m.net_inr) : '—'}</p>
            </div>
          </div>
          <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-muted">
            {n > 0 && <div className="bg-success" style={{ width: `${(m.won / n) * 100}%` }} />}
            {n > 0 && <div className="bg-danger" style={{ width: `${(m.lost / n) * 100}%` }} />}
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            {[['Scans', m?.scans], ['Trades', m?.trades], ['Won', m?.won, 'text-success'], ['Lost', m?.lost, 'text-danger']].map(([k, v, c]) => (
              <div key={k} className="rounded-xl bg-muted/70 px-2 py-2">
                <p className={cn('text-lg font-bold tabular-nums', c)}>{v ?? '—'}</p>
                <p className="text-[10px] text-muted-foreground">{k}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {n ? `Average win ${rs(m.avg_win)} · average loss ${m.avg_loss != null ? rs(-m.avg_loss) : '—'}.` : 'No checked trade this month yet — results fill in each weekday at 3:45 pm.'}
            {m?.unchecked ? ` ${m.unchecked} trade${m.unchecked === 1 ? '' : 's'} not checked.` : ''}
          </p>
        </>
      )}
    </Card>
  )
}

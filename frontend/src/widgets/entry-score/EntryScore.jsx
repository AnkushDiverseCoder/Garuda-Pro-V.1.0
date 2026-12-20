import { useState } from 'react'
import { ChevronDown, Eye, EyeOff, Gauge } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button, Card, Skeleton } from '@/components/ui'
import { fmtIn } from '@/components/common'
import { ENTRY_PAIRS, REV_PAIR, TRACK, useEntryScore } from '@/hooks/useEntryScan'
import { useReversalScore } from '@/hooks/useEarlyReversal'
import { GFS_TEST, GFS_TRACK, useFamilyScore } from '@/hooks/useFamily'

/* My Analysis → Part 2 live score (owner, 19 Dec 2026). Shows how the real signals since the start
   day are doing next to the tested numbers. Remove = delete this folder and its line in the page.
   kind = 'trend' (Trend Pullback) | 'reversal' (Early Reversal) | 'family' (Family Agrees, RSI 9 and 14) — same card. */
const rs = (v) => (v == null ? '—' : `₹${fmtIn(v, 2)}`)
const R = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${fmtIn(v, 2)}R`)
const day = (t) => (t ? new Date(`${t.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }) : '—')
const MIN = 30
/* hidden by default (owner, 19 Dec 2026); "Show" is remembered on this device */
const HKEY = 'garuda:live-score-shown'
const shownAtStart = () => { try { return localStorage.getItem(HKEY) === '1' } catch { return false } }
const TYPE = { pullback: 'Pullback', aggressive: 'Aggressive', small: 'Small (33%)', reversal: 'Reversal (33%)', dip: 'Dip buy', mom: 'Momentum buy' }
const TRACKS = { ...TRACK, ...GFS_TRACK, time: { label: '120 days — closed', tone: 'muted' } }
const FAMILY_PAIRS = [9, 14].map((n) => ({ key: `gfs${n}`, label: `Family Agrees RSI ${n}`, tf: n === 9 ? '(default)' : '', score: GFS_TEST[n].score }))
const NAME = { trend: 'Entry', reversal: 'Early Reversal', family: 'Family Agrees' }

function PairTile({ cfg, s }) {
  const t = cfg.score
  return (
    <div className="rounded-2xl border border-border bg-card p-3.5">
      <p className="text-sm font-semibold">{cfg.label} <span className="font-normal text-muted-foreground">{cfg.tf}</span></p>
      <div className="mt-2 grid grid-cols-3 gap-2 text-center tabular-nums">
        <div><p className="text-xl font-bold">{s.n}</p><p className="text-[11px] text-muted-foreground">signals</p></div>
        <div><p className="text-xl font-bold">{s.winPct == null ? '—' : `${s.winPct}%`}</p><p className="text-[11px] text-muted-foreground">won ({s.won} of {s.closed} closed)</p></div>
        <div><p className={cn('text-xl font-bold', s.avgR > 0 && 'text-success', s.avgR < 0 && 'text-danger')}>{R(s.avgR)}</p><p className="text-[11px] text-muted-foreground">a closed trade</p></div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Tested: {t.won}% won, +{t.r.toFixed(2)}R a trade ({t.trades.toLocaleString('en-IN')} trades).
        {' '}Open now: {s.open}{s.openR != null && <> · standing at <b className={cn(s.openR > 0 ? 'text-success' : s.openR < 0 && 'text-danger')}>{R(s.openR)}</b> on average</>}.
        {s.closed < MIN && ` Judge it after ${MIN} closed trades — a few trades can swing either way.`}
      </p>
    </div>
  )
}

export function EntryScore({ kind = 'trend' }) {
  const trend = useEntryScore()
  const rev = useReversalScore()
  const fam = useFamilyScore()
  const sc = kind === 'reversal' ? { ...rev, signals: rev.signals.map((s) => ({ ...s, pair: 'rev', kind: 'reversal' })), sum: { rev: rev.sum } }
    : kind === 'family' ? fam : trend
  const pairs = kind === 'reversal' ? [REV_PAIR] : kind === 'family' ? FAMILY_PAIRS : ENTRY_PAIRS
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState(shownAtStart)
  const toggle = () => {
    const v = !shown
    setShown(v)
    try { localStorage.setItem(HKEY, v ? '1' : '0') } catch { /* private mode */ }
  }
  const label = Object.fromEntries(pairs.map((p) => [p.key, p.label]))
  return (
    <Card className={cn('p-4', shown && 'space-y-3')}>
      <div className="flex flex-wrap items-center gap-2">
        <Gauge className="size-4 text-info" />
        <h3 className="text-base font-semibold">Live score</h3>
        <span className="text-xs text-muted-foreground">
          every {NAME[kind]} signal of the Strong-list scan since {day(sc.since)}, followed to its exit{sc.updated && ` · updated ${sc.updated} IST`}
        </span>
        <Button size="sm" variant="outline" className="ml-auto" onClick={toggle} aria-expanded={shown}>
          {shown ? <><EyeOff />Hide</> : <><Eye />Show</>}
        </Button>
      </div>
      {!shown ? null : sc.state === 'loading' ? <Skeleton className="h-28 w-full" /> : (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {pairs.map((p) => <PairTile key={p.key} cfg={p} s={sc.sum[p.key] || {}} />)}
          </div>
          <p className="text-xs text-muted-foreground">
            Written down automatically by the daily scan — nobody picks or drops a signal. R = the money at risk (buy − stop):
            stop hit −1R, 1:5 target +5R, {kind === 'reversal' ? 'after 120 trading days' : 'an exit signal'} at that day’s closing price. Same rules as the test; the quantity does not change R.
          </p>
          {sc.signals.length ? (
            <div>
              <button type="button" onClick={() => setOpen(!open)} className="flex items-center gap-1 text-sm font-semibold text-info">
                <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} /> {open ? 'Hide' : 'Show'} all {sc.signals.length} signals
              </button>
              {open && (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-sm tabular-nums">
                    <thead className="text-left text-xs text-muted-foreground">
                      <tr>{['Signal', 'Stock', 'Pair', 'Type', 'Buy', 'Stop', 'Now / exit', 'Result', 'R'].map((h) => <th key={h} className="px-2 py-1.5 font-medium">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {sc.signals.map((s) => {
                        const t = TRACKS[s.status] || TRACKS.open
                        return (
                          <tr key={`${s.pair}|${s.symbol}|${s.date}`} className="border-t border-border">
                            <td className="px-2 py-1.5 whitespace-nowrap">{day(s.date)}</td>
                            <td className="px-2 py-1.5 font-semibold">{s.symbol}</td>
                            <td className="px-2 py-1.5">{label[s.pair] || s.pair}</td>
                            <td className="px-2 py-1.5 whitespace-nowrap text-xs text-muted-foreground">{TYPE[s.kind] || s.kind}{s.half && ' · market down'}</td>
                            <td className="px-2 py-1.5">{rs(s.price)}</td>
                            <td className="px-2 py-1.5 text-danger">{rs(s.stop)}</td>
                            <td className="px-2 py-1.5">{rs(s.last)}{s.closed && <span className="block text-xs text-muted-foreground">{day(s.closed)}</span>}</td>
                            <td className="px-2 py-1.5"><Badge variant={t.tone}>{t.label}</Badge></td>
                            <td className={cn('px-2 py-1.5 font-semibold', s.r > 0 && 'text-success', s.r < 0 && 'text-danger')}>{R(s.r)}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <p className="rounded-xl bg-muted/60 px-3 py-2 text-sm">No new {NAME[kind]} signal yet. The first one will appear here after a daily scan finds it.</p>
          )}
        </>
      )}
    </Card>
  )
}

import { cn } from '@/lib/utils'
import { ACTIONS, niceDay } from '@/lib/sectorAdvice'
import { Badge, ThinBar } from '@/components/ui'

/* Small building blocks every Sectors widget shares. */

export function FlowChip({ flow, className }) {
  if (flow === 'in') return <Badge className={cn('bg-success-soft text-success', className)}>MONEY IN</Badge>
  if (flow === 'out') return <Badge className={cn('bg-danger-soft text-danger', className)}>MONEY OUT</Badge>
  return <Badge variant="neutral" className={className}>NEUTRAL</Badge>
}

export function VerdictChip({ action, className }) {
  const a = ACTIONS[action] || ACTIONS.skip
  return <Badge variant={a.tone} className={cn('font-extrabold', className)}>{a.label}</Badge>
}

const STAGE_TONE = { Early: 'text-success', Mid: 'text-foreground', Mature: 'text-coral', Extended: 'text-danger' }
const STAGE_BAR = { Early: 'green', Mid: 'yellow', Mature: 'coral', Extended: 'red' }

/* "since 06 Aug · MID · 18d in · typ ~30d" — how old this sector's run is */
export function RunCell({ run, className }) {
  if (!run || !run.active) return <span className={cn('text-xs text-muted-foreground', className)}>not leading</span>
  const med = run.median_sessions
  return (
    <div className={cn('min-w-[7.5rem]', className)}
      title={`Leadership = strength vs NIFTY above its 20-day average.\nStarted ${run.started} · ${run.sessions} sessions in · sector +${run.gain_pct ?? 0}% since.\n${run.runs_analyzed} past runs in ~1.5 yr · median length ${med ?? '—'} sessions · median gain ${run.median_gain_pct ?? '—'}%`}>
      <p className="text-xs font-bold">since {niceDay(run.started)}
        {run.stage && <span className={cn('ml-1.5 text-[10px] font-extrabold', STAGE_TONE[run.stage])}>{run.stage.toUpperCase()}</span>}
      </p>
      <p className="text-[11px] text-muted-foreground">{run.sessions}d in{med ? ` · typ ~${med}d` : ''}{run.gain_pct != null ? ` · +${run.gain_pct}%` : ''}</p>
      {med ? <ThinBar className="mt-1 w-24" value={Math.min(100, (run.sessions / med) * 100)} tone={STAGE_BAR[run.stage] || 'yellow'} /> : null}
    </div>
  )
}

/* "7/12 green · 58%" with a bar */
export function BreadthBar({ b, className }) {
  if (!b || b.pct == null) return <span className={cn('text-xs text-muted-foreground', className)}>—</span>
  const tone = b.pct >= 60 ? 'text-success' : b.pct <= 40 ? 'text-danger' : 'text-foreground'
  return (
    <div className={cn('w-24', className)} title={`${b.up} of ${b.total} stocks green today${b.top ? ` · best: ${b.top.sym} ${b.top.pct >= 0 ? '+' : ''}${b.top.pct}%` : ''}`}>
      <div className="flex justify-between text-[11px] text-muted-foreground"><span>{b.up}/{b.total} green</span><b className={tone}>{b.pct}%</b></div>
      <ThinBar className="mt-1" value={b.pct} tone={b.pct >= 60 ? 'green' : b.pct <= 40 ? 'red' : 'yellow'} />
    </div>
  )
}

/* "+1.24%" coloured by direction */
export function PctText({ v, className }) {
  if (v == null) return <span className={cn('text-muted-foreground', className)}>—</span>
  return <span className={cn(v > 0 ? 'text-success' : v < 0 ? 'text-danger' : 'text-muted-foreground', className)}>{v > 0 ? '+' : ''}{Number(v).toFixed(2)}%</span>
}

import { Lightbulb } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ACTIONS } from '@/lib/sectorAdvice'
import { Skeleton } from '@/components/ui'
import { BreadthBar, FlowChip, PctText, RunCell, VerdictChip } from '@/components/common'
import { useSectorRotation } from '@/hooks/useSectors'

const BOX = { yellow: 'bg-primary text-primary-foreground', butter: 'bg-primary-soft', ink: 'bg-hero text-white', coral: 'bg-coral-soft text-coral', neutral: 'bg-muted' }
const ICONS = ['🏁', '🌊', '📈', '👥', '💰', '⚠️']

/* One sector's "what to do", in plain words: verdict, why, steps, when to change your mind. */
export function SectorAdvice({ name, className }) {
  const { sectors } = useSectorRotation()
  const s = sectors.find((x) => x.name === name)
  if (!s) return <Skeleton className={cn('h-72 w-full rounded-3xl', className)} />
  const v = s.verdict
  const tone = (ACTIONS[v.action] || ACTIONS.skip).tone
  return (
    <section className={cn('space-y-5', className)} aria-label={`${s.name}: what to do`}>
      <div className="flex flex-wrap items-center gap-2">
        <Lightbulb className="size-5" />
        <h3 className="text-lg font-semibold">What to do?</h3>
        <VerdictChip action={v.action} />
        <FlowChip flow={s.flow} />
      </div>
      <p className={cn('rounded-2xl p-4 text-base font-semibold leading-snug', BOX[tone])}>{v.headline}</p>

      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-muted p-3 text-xs sm:grid-cols-4">
        <div><p className="text-muted-foreground">1 day</p><PctText v={s.d1} className="font-bold" /></div>
        <div><p className="text-muted-foreground">1 week · #{s.rank_w1 ?? '—'}</p><PctText v={s.w1} className="font-bold" /></div>
        <div><p className="text-muted-foreground">Leadership run</p><RunCell run={s.run} /></div>
        <div><p className="text-muted-foreground">Breadth today</p><BreadthBar b={s.breadth} /></div>
      </div>

      <div>
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Why? (in simple words)</p>
        <ul className="space-y-2">
          {v.why.map((t, i) => <li key={i} className="flex gap-2 text-sm text-muted-foreground"><span aria-hidden>{ICONS[Math.min(i, 5)]}</span><span>{t}</span></li>)}
        </ul>
      </div>

      {s.cycle && (
        <div className={cn('rounded-2xl border-l-4 bg-muted p-4', s.cycle.stretched ? 'border-coral' : 'border-sand')}>
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">The last 18 months</p>
          <p className="mt-1 text-sm font-semibold">{s.cycle.head}</p>
          <p className="mt-1 text-sm text-muted-foreground">{s.cycle.note}</p>
          <p className="mt-2 text-xs text-muted-foreground">This is only for background. It does not say buy or sell.</p>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">What should you do?</p>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm">{v.steps.map((t, i) => <li key={i}>{t}</li>)}</ol>
        </div>
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">Change your mind if…</p>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">{v.mind.map((t, i) => <li key={i}>{t}</li>)}</ul>
        </div>
      </div>
    </section>
  )
}

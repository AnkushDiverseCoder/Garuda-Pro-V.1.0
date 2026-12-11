import { Crown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { niceDay } from '@/lib/sectorAdvice'
import { Card, Skeleton } from '@/components/ui'
import { FlowChip, PctText, TvLink, VerdictChip } from '@/components/common'
import { useSectorRotation } from '@/hooks/useSectors'

const listNames = (a) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`)

/* "Today's quick picture": one plain sentence + the top-3 active sectors. */
export function ActiveSectors({ onSelect, className }) {
  const { sectors, nifty, asOf, state } = useSectorRotation()
  if (!sectors.length) return <Skeleton className={cn('h-56 w-full rounded-3xl', className)} />
  const inflow = sectors.filter((s) => s.flow === 'in').map((s) => s.name)
  const outflow = sectors.filter((s) => s.flow === 'out').map((s) => s.name)
  const sentence = [
    inflow.length ? `Money is flowing into ${listNames(inflow)}` : 'No sector has clear money coming in this week',
    outflow.length ? `and leaving ${listNames(outflow)}.` : '— and none is clearly losing money.',
  ].join(' ')
  return (
    <Card tone="dark" className={cn('relative isolate overflow-clip p-6 sm:p-8', className)}>
      <div aria-hidden className="absolute -right-16 -top-20 -z-10 size-64 rounded-full bg-hero-glow/20 blur-3xl" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 basis-80 flex-1">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-white/60"><Crown className="size-4 text-primary" />Today’s quick picture</p>
          <h2 className="mt-2 text-xl font-semibold leading-snug sm:text-2xl">{sentence}</h2>
        </div>
        {nifty && (
          <div className="text-right text-xs text-white/60">
            <p>NIFTY <b className="text-white">{nifty.last}</b> · <PctText v={nifty.d1} className="font-semibold" /></p>
            <p>as of {asOf}{state === 'loading' ? ' · updating…' : ''}</p>
          </div>
        )}
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {sectors.slice(0, 3).map((s, i) => (
          <button key={s.name} type="button" onClick={() => onSelect?.(s.name)}
            className="rounded-2xl bg-white/[.07] p-4 text-left transition-colors hover:bg-white/[.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">{i + 1}</span>
              <b className="text-base">{s.name}</b>
              <TvLink name={s.name} className="text-white/60" />
              <VerdictChip action={s.verdict.action} className="ml-auto" />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              <span className="text-white/60">1W <PctText v={s.w1} className="font-semibold" /></span>
              <span className="text-white/60">1M <PctText v={s.m1} className="font-semibold" /></span>
              <span className="text-white/60">{s.breadth?.pct == null ? 'breadth —' : `${s.breadth.pct}% green`}</span>
              <FlowChip flow={s.flow} className="ml-auto" />
            </div>
            {s.run?.active && (
              <p className="mt-2 text-xs text-white/60">Leading since <b className="text-white">{niceDay(s.run.started)}</b> · {s.run.sessions} sessions{s.run.median_sessions ? ` (usually ~${s.run.median_sessions})` : ''}{s.run.stage ? ` · ${s.run.stage} stage` : ''}</p>
            )}
          </button>
        ))}
      </div>
    </Card>
  )
}

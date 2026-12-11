import { ChevronRight, Repeat2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton, Sparkline, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { BreadthBar, FlowChip, PctText, RunCell, VerdictChip } from '@/components/common'
import { useSectorRotation } from '@/hooks/useSectors'

/* Every sector ranked by 1W + 1M strength. Table on wide screens, cards on phones.
   Click a row → onSelect(name). */
export function SectorLadder({ onSelect, selected, className }) {
  const { sectors, nifty } = useSectorRotation()
  if (!sectors.length) return <Skeleton className={cn('h-96 w-full rounded-3xl', className)} />
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 px-2 pb-2">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Repeat2 className="size-5" />Sector ladder</h3>
        <span className="text-xs text-muted-foreground">ranked by 1 week + 1 month strength · tap a sector for what to do</span>
        {nifty && <span className="ml-auto text-xs text-muted-foreground">NIFTY: <PctText v={nifty.w1} /> (1W) · <PctText v={nifty.m1} /> (1M)</span>}
      </div>

      {/* wide screens: the full table */}
      <Table wrapperClassName="hidden lg:block">
        <THead><tr>
          <TH>#</TH><TH>Sector</TH><TH className="text-right">1 Day</TH><TH className="text-right">1 Week</TH><TH className="text-right">1 Month</TH>
          <TH className="text-right">3 Months</TH><TH>Strength vs NIFTY (30d)</TH><TH>Leadership run</TH><TH>Breadth today</TH><TH>Flow</TH><TH>What to do</TH>
        </tr></THead>
        <TBody>
          {sectors.map((s) => (
            <TR key={s.name} selected={selected === s.name} onClick={() => onSelect?.(s.name)} className="cursor-pointer"
              tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect?.(s.name))}
              aria-label={`${s.name}: ${s.verdict.headline}`}>
              <TD className={cn('font-bold', s.pos <= 3 ? 'text-foreground' : 'text-muted-foreground')}>{s.pos}</TD>
              <TD><b>{s.name}</b><p className="text-[11px] text-muted-foreground">{s.last}</p></TD>
              <TD className="text-right font-semibold"><PctText v={s.d1} /></TD>
              <TD className="text-right font-bold"><PctText v={s.w1} />{s.rank_w1 <= 3 && <sup className="ml-0.5 text-[10px] text-muted-foreground">#{s.rank_w1}</sup>}</TD>
              <TD className="text-right font-semibold"><PctText v={s.m1} />{s.rank_m1 <= 3 && <sup className="ml-0.5 text-[10px] text-muted-foreground">#{s.rank_m1}</sup>}</TD>
              <TD className="text-right"><PctText v={s.m3} /></TD>
              <TD><Sparkline points={s.rs_spark} base={100} label={`${s.name} strength vs NIFTY`} /></TD>
              <TD><RunCell run={s.run} /></TD>
              <TD><BreadthBar b={s.breadth} /></TD>
              <TD><FlowChip flow={s.flow} /></TD>
              <TD><VerdictChip action={s.verdict.action} /></TD>
            </TR>
          ))}
        </TBody>
      </Table>

      {/* phones / tablets: one card per sector */}
      <div className="grid gap-2 sm:grid-cols-2 lg:hidden">
        {sectors.map((s) => (
          <button key={s.name} type="button" onClick={() => onSelect?.(s.name)}
            className={cn('rounded-2xl border border-border/70 bg-card p-4 text-left transition-colors hover:bg-muted/50', selected === s.name && 'bg-primary-soft/50')}>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-muted-foreground">{s.pos}</span>
              <b>{s.name}</b>
              <VerdictChip action={s.verdict.action} className="ml-auto" />
              <ChevronRight className="size-4 text-muted-foreground" />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span>1D <PctText v={s.d1} className="font-semibold" /></span>
              <span>1W <PctText v={s.w1} className="font-semibold" /></span>
              <span>1M <PctText v={s.m1} className="font-semibold" /></span>
              <FlowChip flow={s.flow} className="ml-auto" />
            </div>
            <div className="mt-3 flex items-end justify-between gap-3">
              <RunCell run={s.run} />
              <Sparkline points={s.rs_spark} base={100} width={96} height={28} label={`${s.name} strength vs NIFTY`} />
            </div>
          </button>
        ))}
      </div>
    </Card>
  )
}

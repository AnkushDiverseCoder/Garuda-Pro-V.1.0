import { LayoutGrid } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui'
import { TvLink, TvWatchlist } from '@/components/common'
import { useSectorHeatmap } from '@/hooks/useSectors'

/* Tile strength grows with the move (capped at ±3%, as in the old Heat Map). */
function tileStyle(pct) {
  const capped = Math.max(-3, Math.min(3, pct))
  const a = 0.12 + (Math.abs(capped) / 3) * 0.5
  if (pct > 0.05) return { backgroundColor: `hsl(var(--success) / ${a.toFixed(2)})` }
  if (pct < -0.05) return { backgroundColor: `hsl(var(--danger) / ${a.toFixed(2)})` }
  return undefined
}

/* Every stock of one sector as a coloured box by today's change (live, 15 s). */
export function SectorHeatmap({ sectorKey, title, className }) {
  const { stocks, state, error } = useSectorHeatmap(sectorKey)
  const up = stocks.filter((s) => s.pct > 0).length
  return (
    <section className={cn('space-y-3', className)} aria-label={`${title || sectorKey} heat map`}>
      <div className="flex flex-wrap items-center gap-2">
        <LayoutGrid className="size-5" />
        <h3 className="text-lg font-semibold">Heat map</h3>
        {stocks.length > 0 && <span className="text-xs text-muted-foreground">{up} of {stocks.length} green · live, every 15 s</span>}
        {stocks.length > 0 && <TvWatchlist small names={stocks.map((s) => s.sym)} file={`${title || sectorKey} heat map`} className="ml-auto" />}
      </div>
      {state === 'loading' && !stocks.length && <Skeleton className="h-40 w-full rounded-2xl" />}
      {state === 'error' && <p className="text-sm text-coral">{error}</p>}
      {stocks.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
          {stocks.map((s) => (
            <div key={s.sym} className="rounded-xl bg-muted p-3" style={tileStyle(s.pct)}>
              <div className="flex items-center justify-between gap-1">
                <b className="truncate text-sm">{s.sym}</b>
                <TvLink name={s.sym} />
              </div>
              <p className="text-xs text-foreground/70">₹{s.ltp.toLocaleString('en-IN')}</p>
              <p className="text-sm font-bold">{s.pct > 0 ? '+' : ''}{s.pct.toFixed(2)}%</p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

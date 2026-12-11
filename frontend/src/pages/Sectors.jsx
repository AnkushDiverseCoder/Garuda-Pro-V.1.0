import { useSearchParams } from 'react-router-dom'
import { Loader2, RefreshCw } from 'lucide-react'
import { Alert, Button, Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui'
import { KiteLock, TvLink } from '@/components/common'
import { useSectorRotation } from '@/hooks/useSectors'
import { ActiveSectors, RotationAlerts, SectorAdvice, SectorHeatmap, SectorLadder, SectorLeaders } from '@/widgets'

/* Markets → Sectors (old Heat Map + Sector Rotation, merged — owner, 11 Dec 2026).
   Layout only: the quick picture, alerts and ladder; tapping a sector opens one
   panel with its advice, heat map and strongest stocks. ?s=<sector> opens it directly. */
export default function Sectors() {
  const [params, setParams] = useSearchParams()
  const { sectors, state, error, reload } = useSectorRotation()
  const selected = params.get('s')
  const sec = sectors.find((x) => x.name === selected)
  const open = (name) => setParams(name ? { s: name } : {}, { replace: !name })

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">Sectors</h1>
          <p className="text-sm text-muted-foreground">Where is the money flowing? Every Nifty sector ranked against NIFTY 50 — live Zerodha data, no AI cost.</p>
        </div>
        <Button variant="soft" size="sm" onClick={() => reload({ quiet: true })} disabled={state === 'idle'}>
          {state === 'loading' ? <Loader2 className="animate-spin" /> : <RefreshCw />}Refresh
        </Button>
      </div>

      <KiteLock className="space-y-4 lg:space-y-5 2xl:space-y-6">
        {state === 'loading' && !sectors.length && (
          <Alert tone="info" title="Loading sector indices, strength lines and breadth…">The first load takes about 10–20 seconds.</Alert>
        )}
        {(state === 'error' || state === 'offline') && <Alert tone="danger" title={error} />}
        <ActiveSectors onSelect={open} />
        <RotationAlerts onSelect={open} />
        <SectorLadder onSelect={open} selected={selected} />
        <p className="text-xs text-muted-foreground">This advice is made by simple rules from today’s data — it is for learning, not a buy/sell order. Markets can change any moment. Always use your own judgement and a stop-loss.</p>
      </KiteLock>

      <Dialog open={!!sec} onOpenChange={(v) => !v && open(null)}>
        {sec && (
          <DialogContent side="right" className="w-full max-w-none space-y-6 rounded-none p-5 sm:w-[min(56rem,92vw)] sm:rounded-l-3xl sm:p-8">
            <div className="pr-8">
              <DialogTitle className="flex items-center gap-2 text-2xl">#{sec.pos} {sec.name}<TvLink name={sec.name} /></DialogTitle>
              <DialogDescription>Index {sec.last} · what to do, its stocks today, and the strongest ones to look at.</DialogDescription>
            </div>
            <SectorAdvice name={sec.name} />
            <hr className="border-border" />
            <SectorHeatmap sectorKey={sec.sector_key} title={sec.name} />
            <hr className="border-border" />
            <SectorLeaders key={sec.sector_key} sectorKey={sec.sector_key} title={sec.name} />
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}

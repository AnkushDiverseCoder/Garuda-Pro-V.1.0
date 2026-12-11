import { useSearchParams } from 'react-router-dom'
import { Loader2, RefreshCw } from 'lucide-react'
import { Alert, Button, Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui'
import { TvLink } from '@/components/common'
import { useResultCalendar } from '@/hooks/useFlows'
import { ResultCompany, ResultList, ResultSummary } from '@/widgets'

/* Markets → Stock Result Calendar (owner, 11 Dec 2026).
   Layout only. Tapping a company opens its panel; ?s=<SYMBOL> opens it directly. */
export default function Results() {
  const [params, setParams] = useSearchParams()
  const { events, state, error, reload } = useResultCalendar()
  const selected = params.get('s')
  const event = events.find((e) => e.symbol === selected && e.is_result) || events.find((e) => e.symbol === selected)
  const open = (sym) => setParams(sym ? { s: sym } : {}, { replace: !sym })

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">Stock Result Calendar</h1>
          <p className="text-sm text-muted-foreground">Which companies announce results, when — and how much they usually move on result day.</p>
        </div>
        <Button variant="soft" size="sm" onClick={() => reload({ quiet: true })}>
          {state === 'loading' ? <Loader2 className="animate-spin" /> : <RefreshCw />}Refresh
        </Button>
      </div>
      {(state === 'error' || state === 'offline') && <Alert tone="danger" title={error} />}
      <ResultSummary onSelect={open} />
      <ResultList onSelect={open} selected={selected} />
      <p className="text-xs text-muted-foreground">Dates come from companies’ board-meeting notices to NSE and can change. Results season is busiest from mid-January, mid-April, mid-July and mid-October. For learning, not a buy/sell order.</p>

      <Dialog open={!!selected} onOpenChange={(v) => !v && open(null)}>
        {selected && (
          <DialogContent side="right" className="w-full max-w-none space-y-6 rounded-none p-5 sm:w-[min(56rem,92vw)] sm:rounded-l-3xl sm:p-8">
            <div className="pr-8">
              <DialogTitle className="flex items-center gap-2 text-2xl">{selected}<TvLink name={selected} /></DialogTitle>
              <DialogDescription>{event?.company || 'Company results'}</DialogDescription>
            </div>
            <ResultCompany key={selected} symbol={selected} event={event} />
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}

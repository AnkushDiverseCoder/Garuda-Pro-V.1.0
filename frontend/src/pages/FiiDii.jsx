import { Loader2, RefreshCw } from 'lucide-react'
import { Alert, Button } from '@/components/ui'
import { useFiiDii } from '@/hooks/useFlows'
import { CashFlows, MarketView, ParticipantSplit, PositionTrend } from '@/widgets'

/* Markets → FII / DII Activity (owner, 11 Dec 2026).
   Layout only. NSE's free public files — works without Zerodha. */
export default function FiiDii() {
  const { state, error, reload, notes } = useFiiDii()
  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">FII / DII Activity</h1>
          <p className="text-sm text-muted-foreground">What foreign investors, domestic institutions, pro traders and retail are doing — cash market and F&amp;O, from NSE’s daily files.</p>
        </div>
        <Button variant="soft" size="sm" onClick={() => reload({ quiet: true })}>
          {state === 'loading' ? <Loader2 className="animate-spin" /> : <RefreshCw />}Refresh
        </Button>
      </div>
      {state === 'loading' && <Alert tone="info" title="Reading NSE’s FII / DII files…">The first load reads 20 days of files and takes about 10–20 seconds.</Alert>}
      {(state === 'error' || state === 'offline') && <Alert tone="danger" title={error} />}
      <MarketView />
      <div className="grid gap-4 lg:gap-5 2xl:gap-6 xl:grid-cols-2">
        <CashFlows />
        <PositionTrend />
      </div>
      <ParticipantSplit />
      <p className="text-xs text-muted-foreground">{notes.join(' ')} NSE publishes the F&amp;O split after the market closes (usually by 7 pm); before that the page shows the previous trading day. For learning, not a buy/sell order.</p>
    </div>
  )
}

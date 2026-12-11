import { useSearchParams } from 'react-router-dom'
import { History, Loader2, RefreshCw } from 'lucide-react'
import { Alert, Button } from '@/components/ui'
import { DateStepper, niceDate } from '@/components/common'
import { useFiiDii } from '@/hooks/useFlows'
import { CashFlows, MarketView, ParticipantSplit, PositionTrend } from '@/widgets'

/* Markets → FII / DII Activity (owner, 11 Dec 2026).
   Layout only. NSE's free public files — works without Zerodha.
   ?d=YYYY-MM-DD shows a past day (owner, 11 Dec: "date-wise data"). */
export default function FiiDii() {
  const [params, setParams] = useSearchParams()
  const date = params.get('d') || ''
  const { state, error, reload, notes, asOf, earliest, today } = useFiiDii(date)
  const setDate = (d) => setParams(d ? { d } : {}, { replace: true })
  const nice = (iso) => niceDate(iso, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-80">
          <h1 className="text-2xl font-semibold tracking-tight">FII / DII Activity</h1>
          <p className="text-sm text-muted-foreground">What foreign investors, domestic institutions, pro traders and retail are doing — cash market and F&amp;O, from NSE’s daily files.</p>
        </div>
        <DateStepper value={date} shown={asOf} onChange={setDate} min={earliest} max={today || undefined} />
        {!date && (
          <Button variant="soft" size="sm" onClick={() => reload({ quiet: true })}>
            {state === 'loading' ? <Loader2 className="animate-spin" /> : <RefreshCw />}Refresh
          </Button>
        )}
      </div>
      {date && asOf && (
        <Alert tone="info" icon={<History />} title={`Showing ${nice(asOf)}`}>
          {asOf !== date ? `${nice(date)} was not a trading day, so this is the trading day before it. ` : ''}
          The 20-day chart and the changes are counted up to this day. Press “Latest” to go back to today.
        </Alert>
      )}
      {state === 'loading' && <Alert tone="info" title="Reading NSE’s FII / DII files…">A day not seen before takes about 10–20 seconds the first time; after that it opens at once.</Alert>}
      {(state === 'error' || state === 'offline') && <Alert tone="danger" title={error} />}
      <MarketView date={date} />
      <div className="grid gap-4 lg:gap-5 2xl:gap-6 xl:grid-cols-2">
        <CashFlows date={date} />
        <PositionTrend date={date} />
      </div>
      <ParticipantSplit date={date} />
      <p className="text-xs text-muted-foreground">{notes.join(' ')} NSE publishes the F&amp;O split after the market closes (usually by 7 pm); before that “Latest” shows the previous trading day. For learning, not a buy/sell order.</p>
    </div>
  )
}

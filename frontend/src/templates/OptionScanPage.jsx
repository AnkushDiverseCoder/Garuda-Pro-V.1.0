import { useSearchParams } from 'react-router-dom'
import { Loader2, Play, ShieldCheck } from 'lucide-react'
import { Alert, Button, Card, Skeleton, Tabs, TabsList, TabsTrigger } from '@/components/ui'
import { KiteGate, PanchangNote, SymbolPicker } from '@/components/common'
import { useFnoStocks, useOptionScan } from '@/hooks/useOptionScan'
import { OptionReport, ReportChartCheck, ScanTiming } from '@/widgets'

/* The ONE page for Options Buying and Options Selling (intraday). A page only
   passes a config: { side, title, intro, notice }. Four tabs, same logic. */
export const OPTION_TABS = [
  { id: 'NIFTY', slug: 'nifty', label: 'Nifty50', name: 'NIFTY 50' },
  { id: 'BANKNIFTY', slug: 'banknifty', label: 'BankNifty', name: 'NIFTY BANK' },
  { id: 'SENSEX', slug: 'sensex', label: 'Sensex', name: 'SENSEX' },
  { id: 'STOCK', slug: 'stock', label: 'Stocks (F&O)', name: 'an F&O stock' },
]

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

function ScanTab({ side, tab, symbol = '' }) {
  const { result, running, seconds, error, run, teamRunning, loading } = useOptionScan(side, tab.id)
  const isStock = tab.id === 'STOCK'
  const fno = useFnoStocks(isStock)
  /* opened from another page with a stock already chosen (?t=stock&s=ITC) */
  const noOptions = isStock && symbol && fno.stocks?.length > 0 && !fno.stocks.includes(symbol)

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <PanchangNote />
      <Card className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
        <div className="min-w-0 flex-1 basis-72">
          <p className="font-semibold">{isStock ? 'Pick one F&O stock to scan' : `Scan ${tab.name} now`}</p>
          <p className="text-sm text-muted-foreground">
            Live Zerodha option chain → Claude → one decision with stop loss, target and time exit. Takes 1–3 minutes and uses AI balance.
          </p>
        </div>
        {isStock ? (
          <SymbolPicker list={fno.stocks} initial={noOptions ? '' : symbol} action={running ? 'Scanning…' : 'Run scan'} disabled={running}
            placeholder="Search an F&O stock…" onPick={(s) => !running && run(s)} className="w-full sm:w-auto" />
        ) : (
          <Button variant="ink" onClick={() => run()} disabled={running}>
            {running ? <Loader2 className="animate-spin" /> : <Play />}{running ? 'Scanning…' : `Run ${tab.label} scan`}
          </Button>
        )}
      </Card>
      {isStock && fno.error && <Alert tone="warning" title={fno.error} />}
      {noOptions && <Alert tone="warning" title={`${symbol} has no options to trade — pick another F&O stock.`} />}
      {isStock && symbol && !noOptions && !running && <Alert tone="info" title={`${symbol} is ready — press Run scan.`} />}
      {running && (
        <Alert tone="info" icon={<Loader2 className="animate-spin" />} title={`Reading live data and asking Claude… ${clock(seconds)}`}>
          Usually 1–3 minutes. You can leave this page — the report is saved to Scan History and shows here when you come back today.
        </Alert>
      )}
      {teamRunning && !running && (
        <Alert tone="info" icon={<Loader2 className="animate-spin" />} title={`${teamRunning} is running this scan now — the new report will appear here by itself.`} />
      )}
      {error && !running && <Alert tone="danger" title={error} />}
      {loading && <Skeleton className="h-72 w-full rounded-2xl" />}
      {result && <ReportChartCheck result={result} />}
      {result && <OptionReport result={result} />}
      {!result && !running && !error && !loading && (
        <p className="px-1 text-sm text-muted-foreground">No {tab.label} scan yet. The first report will stay here for the whole team until the next scan.</p>
      )}
    </div>
  )
}

export function OptionScanPage({ side, title, intro, notice }) {
  const [params, setParams] = useSearchParams()
  const tab = OPTION_TABS.find((t) => t.slug === params.get('t')) || OPTION_TABS[0]

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-80">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{intro}</p>
        </div>
        <Tabs className="min-w-0 max-w-full" value={tab.slug} onValueChange={(v) => setParams(v === 'nifty' ? {} : { t: v }, { replace: true })}>
          <TabsList aria-label="What to scan" className="max-w-full">
            {OPTION_TABS.map((t) => <TabsTrigger key={t.slug} value={t.slug}>{t.label}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      </div>
      {notice && <Alert tone="warning" icon={<ShieldCheck />} title={notice.title}>{notice.text}</Alert>}
      <ScanTiming />
      <KiteGate what={`the ${title} scan`}>
        <ScanTab key={`${side}:${tab.id}`} side={side} tab={tab} symbol={tab.id === 'STOCK' ? (params.get('s') || '').toUpperCase() : ''} />
      </KiteGate>
    </div>
  )
}

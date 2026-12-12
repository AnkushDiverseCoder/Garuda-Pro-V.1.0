import { useRef } from 'react'
import { Loader2, Lock, RefreshCw } from 'lucide-react'
import { Alert, Button } from '@/components/ui'
import { KiteGate, PdfButton } from '@/components/common'
import { usePortfolio, usePortfolioTrend } from '@/hooks/usePortfolio'
import { pdfFileName } from '@/lib/pdf'
import {
  ZerodhaAllocation, ZerodhaFunds, ZerodhaFuture, ZerodhaHealth, ZerodhaHoldings,
  ZerodhaMovers, ZerodhaRaw, ZerodhaSummary, ZerodhaToday, ZerodhaValue,
} from '@/widgets'

/* My Zerodha (owner, 12 Dec 2026) — layout only. The logged-in user's OWN
   Zerodha account: holdings, mutual funds, SIPs, cash, today's trading, with
   charts and a health check. Nobody else can see it. */
function Body() {
  const ref = useRef(null)
  const p = usePortfolio()
  const tr = usePortfolioTrend()
  const busy = p.state === 'loading' || tr.state === 'loading'
  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-80">
          <h1 className="text-2xl font-semibold tracking-tight">My Zerodha</h1>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><Lock className="size-3.5" />Your own Zerodha account — only you can see this page’s figures.</p>
        </div>
        <Button variant="soft" size="sm" onClick={() => { p.reload({ quiet: true }); tr.reload({ quiet: true }) }}>
          {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />}Refresh
        </Button>
        <PdfButton title="My Zerodha" file={() => pdfFileName('My Zerodha')} getElement={() => ref.current} variant="default" />
      </div>
      {(p.state === 'error' || p.state === 'offline') && <Alert tone="danger" title={p.error} />}
      {p.notes.map((n) => <Alert key={n} tone="warning" title={n} />)}
      <div ref={ref} className="space-y-4 lg:space-y-5 2xl:space-y-6">
        {/* owner, 12 Dec 2026: Zerodha's own data first, exactly, then our analytics */}
        <ZerodhaRaw />
        <h2 className="pt-2 text-xl font-semibold tracking-tight">Garuda’s analysis of this data</h2>
        <ZerodhaSummary />
        <div className="grid gap-4 lg:gap-5 2xl:gap-6 [&>*]:min-w-0 xl:grid-cols-2">
          <ZerodhaValue />
          <ZerodhaFuture />
        </div>
        <div className="grid gap-4 lg:gap-5 2xl:gap-6 [&>*]:min-w-0 xl:grid-cols-12">
          <ZerodhaAllocation className="xl:col-span-8" />
          <ZerodhaHealth className="xl:col-span-4" />
        </div>
        <ZerodhaHoldings />
        <div className="grid gap-4 lg:gap-5 2xl:gap-6 [&>*]:min-w-0 xl:grid-cols-12">
          <ZerodhaFunds className="xl:col-span-8" />
          <ZerodhaMovers className="xl:col-span-4" />
        </div>
        <ZerodhaToday />
      </div>
      <p className="text-xs text-muted-foreground">Prices refresh every minute while Zerodha is connected. Zerodha does not share buy dates or dividends, so yearly return (XIRR) is not shown.</p>
    </div>
  )
}

export default function MyZerodha() {
  return <KiteGate what="your Zerodha dashboard"><Body /></KiteGate>
}

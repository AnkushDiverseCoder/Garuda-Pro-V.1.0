import { useSearchParams } from 'react-router-dom'
import { KiteLock, LiveBadge } from '@/components/common'
import { useAuth } from '@/auth/AuthContext.jsx'
import { useLiveState } from '@/hooks/useMarket'
import { IndexStrip, IntradayFive, MarketPulse, MarketSession, MarketTrend, PanchangStrip, PcrCard, ScanMonth, SectorMoney, TodayScans, TopMovers } from '@/widgets'

/* Overview — layout only. Every block is an independent widget (src/widgets).
   Live Zerodha data; until this user connects Zerodha the live area is
   switched off (KiteLock) and the banner at the top says why.
   Full width: 12-column grid that re-flows into more columns on very wide screens. */
export default function Dashboard() {
  const live = useLiveState()
  const { user } = useAuth()
  const [params] = useSearchParams()
  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <LiveBadge connected={live.connected} phase={live.phase} />
      <PanchangStrip />
      <KiteLock className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <IndexStrip />
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5 2xl:gap-6">
        <MarketPulse className="lg:col-span-7 min-[1800px]:col-span-5" />
        <MarketSession className="lg:col-span-5 min-[1800px]:col-span-4" />
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1 lg:gap-5 min-[1800px]:col-span-3 2xl:gap-6">
          <MarketTrend />
          <PcrCard />
        </div>
        <TopMovers key={params.get('movers') || ''} className="lg:col-span-7 min-[1800px]:col-span-8"
          extraTabs={[{ value: 'intraday', label: 'Intraday 5', content: <IntradayFive /> }]}
          defaultTab={params.get('movers') === 'intraday' ? 'intraday' : 'gainers'} />
        <SectorMoney className="lg:col-span-12 min-[1800px]:col-span-4" gridClassName="sm:grid-cols-2 min-[1800px]:grid-cols-1" />
      </div>
      </KiteLock>
      {/* the team's scans — read from saved reports, so shown even before Zerodha is connected */}
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5 2xl:gap-6">
        <TodayScans className="lg:col-span-8 min-[1800px]:col-span-9" />
        <ScanMonth analysisLink={user?.role === 'admin'} className="lg:col-span-4 min-[1800px]:col-span-3" />
      </div>
    </div>
  )
}

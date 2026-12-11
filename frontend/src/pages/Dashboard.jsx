import { DummyBadge } from '@/components/common'
import { IndexStrip, MarketPulse, MarketSession, MarketTrend, Motivation, PcrCard, TopMovers } from '@/widgets'

/* Overview — layout only. Every block is an independent widget (src/widgets).
   Full width: 12-column grid that re-flows into more columns on very wide screens. */
export default function Dashboard() {
  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <DummyBadge />
      <IndexStrip />
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5 2xl:gap-6">
        <MarketPulse className="lg:col-span-7 min-[1800px]:col-span-5" />
        <MarketSession className="lg:col-span-5 min-[1800px]:col-span-4" />
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1 lg:gap-5 min-[1800px]:col-span-3 2xl:gap-6">
          <MarketTrend />
          <PcrCard />
        </div>
        <TopMovers className="lg:col-span-7 min-[1800px]:col-span-8" />
        <Motivation className="lg:col-span-12 min-[1800px]:col-span-4" stackedClassName="min-[1800px]:flex-col" />
      </div>
    </div>
  )
}

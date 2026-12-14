import { Outlet } from 'react-router-dom'
import { AiBalanceBanner, ConnectZerodhaBanner, DataLossBanner, MarketBellRinger, SetupBanner } from '@/components/common'
import { Rail } from './Rail'
import { GreetingHeader, MobileTopBar } from './TopBar'
import { BottomTabBar } from './BottomTabBar'

/* App frame — FULL WIDTH at every screen size (no max-width cap).
   Pieces are independent files: Rail, MobileTopBar, GreetingHeader, BottomTabBar. */
export default function AppShell() {
  return (
    <div className="min-h-dvh lg:p-3 2xl:p-4">
      <div className="flex min-h-dvh w-full bg-background lg:min-h-[calc(100dvh-1.5rem)] lg:rounded-3xl lg:shadow-lift 2xl:min-h-[calc(100dvh-2rem)]">
        <Rail />
        <div className="flex min-w-0 flex-1 flex-col px-4 pb-28 pt-4 sm:px-6 lg:py-7 lg:pl-2 lg:pr-8 2xl:pr-10">
          <MobileTopBar />
          <GreetingHeader />
          <DataLossBanner />
          <SetupBanner />
          <ConnectZerodhaBanner />
          <AiBalanceBanner />
          <main className="animate-fade-in">
            <Outlet />
          </main>
        </div>
      </div>
      <BottomTabBar />
      <MarketBellRinger />
    </div>
  )
}

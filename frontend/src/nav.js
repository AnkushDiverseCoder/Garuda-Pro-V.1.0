import { LayoutGrid, CandlestickChart, Radar, LineChart, BookOpen, Settings } from 'lucide-react'

/* Single source of the top menu. Only Overview is built in phase 1 —
   every other tab is a placeholder until the owner moves it over. */
export const NAV = [
  { to: '/app/dashboard', label: 'Overview', icon: LayoutGrid },
  { to: '/app/markets', label: 'Markets', icon: CandlestickChart },
  { to: '/app/scanner', label: 'Scanner', icon: Radar },
  { to: '/app/analysis', label: 'Analysis', icon: LineChart },
  { to: '/app/journal', label: 'Trade Journal', icon: BookOpen },
  { to: '/app/settings', label: 'Settings', icon: Settings },
]

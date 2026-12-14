import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './auth/AuthContext.jsx'
import AppShell from './layout/AppShell.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import UiKit from './pages/UiKit.jsx'
import Settings from './pages/Settings.jsx'
import Sectors from './pages/Sectors.jsx'
import FiiDii from './pages/FiiDii.jsx'
import Results from './pages/Results.jsx'
import OptionsBuying from './pages/OptionsBuying.jsx'
import OptionsSelling from './pages/OptionsSelling.jsx'
import History from './pages/History.jsx'
import ScanAnalysis from './pages/ScanAnalysis.jsx'
import OptionChain from './pages/OptionChain.jsx'
import TradeJournal from './pages/TradeJournal.jsx'
import Panchang from './pages/Panchang.jsx'
import Calculator from './pages/Calculator.jsx'
import StockScreener from './pages/StockScreener.jsx'
import MyZerodha from './pages/MyZerodha.jsx'
import MyAnalysis from './pages/MyAnalysis.jsx'
import Scorecard from './pages/Scorecard.jsx'
import SwingScanPage from './pages/SwingScanPage.jsx'
import MyWatchlist from './pages/MyWatchlist.jsx'
import { ComingSoonPage } from './templates/ComingSoonPage.jsx'
import { HIDDEN, leaves } from './nav.js'

/* Pages already moved over (each cycle adds its own) */
const BUILT = ['/app/dashboard', '/app/settings', '/app/markets/sectors', '/app/markets/fii-dii', '/app/markets/results',
  '/app/scanner/options/buying', '/app/scanner/options/selling', '/app/history', '/app/history/analysis', '/app/analysis/option-chain', '/app/journal', '/app/panchang', '/app/calculator', '/app/scanner/stock-screener', '/app/zerodha', '/app/analysis/mine']

function Protected({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/" replace />
}

/* While the server answers "is this browser still signed in?" (a split second) */
function Starting() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status" aria-label="Opening Garuda Pro">
      <span className="flex size-14 animate-pulse items-center justify-center rounded-full bg-hero"><img src="/namam.svg" alt="" className="size-8" /></span>
    </div>
  )
}

export default function App() {
  const { user, ready } = useAuth()
  if (!ready) return <Starting />
  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to="/app/dashboard" replace /> : <Login />} />
      {/* component preview — open without logging in */}
      <Route path="/ui" element={<UiKit />} />
      <Route path="/app" element={<Protected><AppShell /></Protected>}>
        <Route index element={<Navigate to="/app/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="zerodha" element={<MyZerodha />} />
        <Route path="ui" element={<UiKit embedded />} />
        <Route path="settings" element={<Settings />} />
        <Route path="markets/sectors" element={<Sectors />} />
        <Route path="markets/fii-dii" element={<FiiDii />} />
        <Route path="markets/results" element={<Results />} />
        <Route path="scanner/options/buying" element={<OptionsBuying />} />
        <Route path="scanner/options/selling" element={<OptionsSelling />} />
        <Route path="history" element={<History />} />
        <Route path="history/analysis" element={<ScanAnalysis />} />
        <Route path="analysis/option-chain" element={<OptionChain />} />
        <Route path="analysis/mine" element={<MyAnalysis />} />
        <Route path="journal" element={<TradeJournal />} />
        <Route path="panchang" element={<Panchang />} />
        <Route path="calculator" element={<Calculator />} />
        <Route path="scanner/stock-screener" element={<StockScreener />} />
        <Route path="scorecard" element={<Scorecard />} />
        <Route path="swing" element={<SwingScanPage />} />
        <Route path="watchlist" element={<MyWatchlist />} />
        {/* old Garuda scanner addresses → the two new pages (owner, 11 Dec) */}
        <Route path="scanner/nifty50/buying" element={<Navigate to="/app/scanner/options/buying" replace />} />
        <Route path="scanner/nifty50/selling" element={<Navigate to="/app/scanner/options/selling" replace />} />
        <Route path="scanner/stock/buying" element={<Navigate to="/app/scanner/options/buying?t=stock" replace />} />
        <Route path="scanner/stock/selling" element={<Navigate to="/app/scanner/options/selling?t=stock" replace />} />
        <Route path="scanner/banknifty/analysis" element={<Navigate to="/app/scanner/options/buying?t=banknifty" replace />} />
        {/* old Garuda addresses → the merged Sectors page */}
        <Route path="markets/heatmap" element={<Navigate to="/app/markets/sectors" replace />} />
        <Route path="markets/sector-rotation" element={<Navigate to="/app/markets/sectors" replace />} />
        {/* every page not moved over yet: the shared coming-soon template with
            the old menu's note. A cycle replaces its entries with real pages. */}
        {[...leaves(), ...HIDDEN].filter((p) => !BUILT.includes(p.to)).map((p) => (
          <Route key={p.to} path={p.to.replace('/app/', '')} element={<ComingSoonPage title={p.label} section={p.section} text={p.note || undefined} />} />
        ))}
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

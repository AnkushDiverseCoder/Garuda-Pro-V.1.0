import {
  Building2, Calculator, Eye, History, LayoutDashboard,
  LineChart, MoonStar, NotebookPen, Radar, Settings, Wallet,
} from 'lucide-react'

/*
  Removed by the owner on 11 Dec 2026 (not wanted in Garuda Pro): Options Lab,
  ETF Se Sthir Bhavishya, BTST / STBT, Akhilesh Scan, Walk in Knowledge Garden,
  and every Analysis page except Option Chain + My Analysis. Also never carried
  over: Common Market View, Dec Expiry Scanner, My Stock Desk, Momentum Watchlist.
  Removed by the owner on 12 Dec 2026: Smart Invest, Client Ledger (all ten
  pages) and Manuals. Panchang STAYS (owner wants it; plan to be discussed).

  Garuda Pro — the ONE menu file. The left rail, its sub-menu panel, the phone
  menu sheet AND the routes are all generated from this list, so the menu is
  only ever edited here. Same sections, same order, same paths and the same
  page notes as the old Garuda Investment menu (paths kept so bookmarks work).

  item   = { label, icon?, to?, note?, children? }   (max 3 levels deep)
  `note` shows on a page that has not been moved over yet.
*/
export const NAV = [
  { label: 'Overview', icon: LayoutDashboard, to: '/app/dashboard' },
  // owner, 12 Dec 2026 — each user sees only their OWN Zerodha account
  { label: 'My Zerodha', icon: Wallet, to: '/app/zerodha', note: 'Your own Zerodha holdings, mutual funds, SIPs and cash — charts, future value and a health check. Only you can see it.' },
  { label: 'Markets', icon: Building2, children: [
    { label: 'Sectors', to: '/app/markets/sectors', note: 'Where is the money flowing? Sector ladder, heat map and the strongest stocks, with what to do.' },
    { label: 'FII / DII Activity', to: '/app/markets/fii-dii', note: 'What FII, DII, Pro and Retail are doing — and their view on the market.' },
    { label: 'Stock Result Calendar', to: '/app/markets/results', note: 'Upcoming result dates, with the typical move on result day.' },
  ] },
  { label: 'Scanner', icon: Radar, children: [
    { label: 'Options Buying (Intraday)', to: '/app/scanner/options/buying', note: 'Call Buy, Put Buy or Long Straddle on Nifty50, BankNifty, Sensex or one F&O stock — live Zerodha data and Claude.' },
    { label: 'Options Selling (Intraday)', to: '/app/scanner/options/selling', note: 'Hedged Call Sell, Put Sell or Short Straddle on Nifty50, BankNifty, Sensex or one F&O stock — live Zerodha data and Claude.' },
    // owner, 14 Dec 2026
    { label: 'Scan Scorecard', to: '/app/scorecard', note: 'Which scan, which time and which call has worked — from real evening results.' },
  ] },
  { label: 'Analysis', icon: LineChart, children: [
    { label: 'Option Chain', to: '/app/analysis/option-chain', note: 'Live option chain with OI, IV and change, support and resistance walls and OI build-up — via Kite.' },
    { label: 'My Analysis', to: '/app/analysis/mine', note: 'Part 1: NIFTY 500 checked with 6 company checks → Investable / Watchlist / Avoid. Part 2: chart entry scan on the Investable list (coming).' },
    // owner, 14 Dec 2026: moved here from Scanner (Scanner keeps only Buying, Selling, Scorecard)
    { label: 'Swing Scan (Stocks)', to: '/app/swing', note: 'Breakout and pullback stocks for 2–15 day trades, made after every close — buy above, stop loss and target.' },
  ] },
  { label: 'Panchang', icon: MoonStar, to: '/app/panchang', note: 'Hindu almanac — today\'s Panchang plus Trayodashi, Amavasya & Panchak dates, for any Indian city.' },
  { label: 'My Watchlist', icon: Eye, to: '/app/watchlist', note: 'Stocks I am waiting for, with a price alert to my phone.' },
  { label: 'Trade Journal', icon: NotebookPen, to: '/app/journal', note: 'Log every trade, review performance, learn from your history.' },
  { label: 'Calculator', icon: Calculator, to: '/app/calculator', note: 'Trading & investing calculators — position sizing, risk, SIP, SWP and loan EMI, with charts.' },
  { label: 'Scan History', icon: History, to: '/app/history', note: 'Every completed scan saved with name, date & time — re-open any report as a PDF.' },
  { label: 'Settings', icon: Settings, to: '/app/settings', note: 'Kite connection, user & feature assignment (Admin), backups, preferences.' },
]

/* Routed pages that are not in the menu (opened from the account menu etc.).
   Stock Screener: ON HOLD by the owner (12 Dec 2026) — hidden from the menu,
   page kept at /app/scanner/stock-screener; its nightly build is paused in main.py. */
export const HIDDEN = [
  { label: 'My profile', to: '/app/profile', note: 'Your profile, sign-in history and messages to the Admin.' },
]

/* Every page with a real path, flattened (for routes + coming-soon notes). */
export function leaves(items = NAV, section = null) {
  let out = []
  for (const it of items) {
    const sec = section || it.label
    if (it.to) out.push({ to: it.to, label: it.label, note: it.note || '', section: sec })
    if (it.children) out = out.concat(leaves(it.children, sec))
  }
  return out
}

/* Is `pathname` inside this menu item (itself or any page below it)? */
export function contains(item, pathname) {
  if (item.to && (pathname === item.to || pathname.startsWith(item.to + '/'))) return true
  return (item.children || []).some((c) => contains(c, pathname))
}

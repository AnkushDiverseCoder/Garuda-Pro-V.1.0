import {
  BookOpen, Building2, Calculator, FlaskConical, GraduationCap, History, Landmark, LayoutDashboard,
  LineChart, MoonStar, NotebookPen, PiggyBank, Radar, Settings, Sparkles, Sunset, WandSparkles,
} from 'lucide-react'

/*
  Garuda Pro — the ONE menu file. The left rail, its sub-menu panel, the phone
  menu sheet AND the routes are all generated from this list, so the menu is
  only ever edited here. Same sections, same order, same paths and the same
  page notes as the old Garuda Investment menu (paths kept so bookmarks work).

  item   = { label, icon?, to?, note?, children? }   (max 3 levels deep)
  `note` shows on a page that has not been moved over yet.
*/
export const NAV = [
  { label: 'Overview', icon: LayoutDashboard, to: '/app/dashboard' },
  { label: 'Markets', icon: Building2, children: [
    { label: 'Heat Map', to: '/app/markets/heatmap', note: 'Colour-coded grid of a sector’s stocks by performance, with a sector selector.' },
    { label: 'Sector Rotation', to: '/app/markets/sector-rotation', note: 'Where is the money flowing? Sector ladder, strength-vs-NIFTY lines, breadth and rotation alerts.' },
    { label: 'Sector History', to: '/app/markets/sector-history', note: '10 years of sector returns — and what each one cost to hold.' },
    { label: 'FII / DII Activity', to: '/app/markets/fii-dii', note: 'Daily buy/sell activity of foreign and domestic institutions.' },
    { label: 'Stock Result Calendar', to: '/app/markets/results', note: 'Upcoming quarterly result dates for stocks.' },
  ] },
  { label: 'Scanner', icon: Radar, children: [
    { label: 'Nifty50 Scan', children: [
      { label: 'Option Selling', to: '/app/scanner/nifty50/selling', note: 'Scan Nifty50 names for option-selling setups on live Kite data.' },
      { label: 'Option Buying', to: '/app/scanner/nifty50/buying', note: 'Scan Nifty50 names for option-buying setups on live Kite data.' },
    ] },
    { label: 'Bank Nifty', to: '/app/scanner/banknifty/analysis', note: 'Live Bank Nifty intraday market analysis — trend, probabilities, ATM side, news sentiment.' },
    { label: 'Stock Scan', children: [
      { label: 'Option Selling', to: '/app/scanner/stock/selling', note: 'Scan the wider F&O stock universe for option-selling setups.' },
      { label: 'Option Buying', to: '/app/scanner/stock/buying', note: 'Scan the wider F&O stock universe for option-buying setups.' },
    ] },
    { label: 'Standard Scans', children: [
      { label: 'Breakout Scan', to: '/app/scanner/swing/breakout', note: 'Find stocks breaking out of consolidation on live data.' },
      { label: 'Pullback Scan', to: '/app/scanner/swing/pullback', note: 'Find healthy pullbacks to support within an uptrend.' },
      { label: 'Golden Crossover', to: '/app/scanner/swing/golden-crossover', note: 'Find 50-EMA crossing above 200-EMA (golden cross).' },
    ] },
    { label: 'Garuda\'s Scans', children: [
      { label: 'Trend Based Scan', to: '/app/scanner/garuda/confluence', note: 'The owner’s own system — higher-timeframe gate, GMMA, relative strength and TBS_RSI, with the trade, the position size and the reasoning worked out.' },
      { label: '5 EMA Strategy', to: '/app/scanner/swing/ema5', note: 'Power of Stocks 5 EMA mean-reversion setup — 1H, Daily, Weekly and Monthly, with entry, stop and targets.' },
      { label: 'Momentum Scan', to: '/app/scanner/garuda/momentum', note: 'A rotating portfolio of the strongest stocks — ranked by relative strength, rebalanced monthly, with tax and charges counted.' },
      { label: 'Dual Supertrend (Asif)', to: '/app/scanner/garuda/supertrend', note: 'Asif’s method, credited to him — the higher timeframe picks the side, your own timeframe picks the moment. Not measured by this desk.' },
    ] },
  ] },
  { label: 'Analysis', icon: LineChart, children: [
    { label: 'Trend Analysis', children: [
      { label: 'Stock Trend', to: '/app/analysis/trend/stock', note: 'Multi-timeframe trend read for any stock.' },
      { label: 'Index Trend', to: '/app/analysis/trend/index', note: 'Multi-timeframe trend read for indices.' },
    ] },
    { label: 'Option Chain', to: '/app/analysis/option-chain', note: 'Live option chain with OI, IV and change — via Kite.' },
    { label: 'Open Interest Analysis', to: '/app/analysis/oi', note: 'OI build-up, long/short interpretation across strikes.' },
    { label: 'Support & Resistance', to: '/app/analysis/sr', note: 'Auto-detected key support and resistance levels.' },
    { label: 'Institutional S/R Engine', to: '/app/analysis/institutional-sr', note: 'Where big players are likely buying/selling — 21 factors across monthly/weekly/daily merged into zones.' },
    { label: 'Fundamental Scan', to: '/app/analysis/fundamental', note: 'Score a screener.in / Tickertape CSV against the 9-stage fundamental framework.' },
    { label: 'Near the Highs', to: '/app/analysis/near-highs', note: 'Where every stock stands against its own 52-week and multi-year range — and how much of the market is pressed against its ceiling. Worked out once a day after the close.' },
  ] },
  { label: 'Options Lab', icon: FlaskConical, children: [
    { label: 'Scenario Lab', to: '/app/options/lab', note: 'Build any option position and see exactly what it does — payoff, break-evens, Greeks, and the whole map of index levels against days.' },
    { label: 'Paper Desk', to: '/app/options/desk', note: 'Leave a position standing and mark it against real days at real prices — no money in it, and no way to peek at tomorrow.' },
    { label: 'Your Record', to: '/app/options/record', note: 'What you did when a position went past the band, and how it turned out — counted only from positions walked forward blind.' },
  ] },
  { label: 'ETF Se Sthir Bhavishya', icon: PiggyBank, to: '/app/etf', note: 'Ten-sector ETF accumulation — slice-based averaging into fallen sectors, timed by RS, Supertrend and RSI, with both profit-booking styles computed live.' },
  { label: 'BTST / STBT', icon: Sunset, to: '/app/btst', note: 'Run near 3 PM — forecasts tomorrow\'s open (gap + continuation vs reversal) and suggests one overnight play.' },
  { label: 'Akhilesh Scan', icon: Sparkles, to: '/app/akhilesh', note: 'Two-stage desk workflow: pre-market regime engine, then the live master scanner.' },
  { label: 'Panchang', icon: MoonStar, to: '/app/panchang', note: 'Hindu almanac — today\'s Panchang plus Trayodashi, Amavasya & Panchak dates, for any Indian city.' },
  { label: 'Trade Journal', icon: NotebookPen, to: '/app/journal', note: 'Log every trade, review performance, learn from your history.' },
  { label: 'Calculator', icon: Calculator, to: '/app/calculator', note: 'Trading & investing calculators — position sizing, risk, SIP, SWP and loan EMI, with charts.' },
  { label: 'Smart Invest', icon: WandSparkles, to: '/app/smart-invest', note: 'Plan a lumpsum + SIP with step-up, top-ups and withdrawals — milestones, your actual return, and scenarios side by side.' },
  { label: 'Walk in Knowledge Garden', icon: GraduationCap, to: '/app/education', note: '19 sessions from what a share is, through risk, to F&O strategy. Private study material.' },
  { label: 'Scan History', icon: History, to: '/app/history', note: 'Every completed scan saved with name, date & time — re-open any report as a PDF.' },
  { label: 'Client Ledger', icon: Landmark, children: [
    { label: 'Daily Entries', to: '/app/ledger/entries', note: 'Money in, challans paid. One entry per event — the day book of the office.' },
    { label: 'Bank Import', to: '/app/ledger/bank-import', note: 'Upload the bank statement — deposits arrive already matched to a client, waiting to be approved rather than typed.' },
    { label: 'Compliance', to: '/app/ledger/compliance', note: 'What is still to file this month, and what every late challan cost in days.' },
    { label: 'Party Ledger', to: '/app/ledger/party', note: 'A full statement for any client — what came in, what went out, and what is still held.' },
    { label: 'Aging', to: '/app/ledger/aging', note: 'Who has been sitting in deficit, and for how long — money the office funded and has not got back.' },
    { label: 'Trial Balance', to: '/app/ledger/trial-balance', note: 'Every balance on one page, and the proof the two sides agree.' },
    { label: 'Reconciliation', to: '/app/ledger/reconcile', note: 'Bank book, and the proof your ledger agrees with what the bank actually shows.' },
    { label: 'Month End', to: '/app/ledger/month-end', note: 'Charge the monthly fees, then close the month so nothing can change behind you.' },
    { label: 'Establishments', to: '/app/ledger/establishments', note: 'The client master — names, fees and codes, with a bulk upload template.' },
    { label: 'Heads & Banks', to: '/app/ledger/setup', note: 'The statutory heads money is paid under, and the bank accounts it moves through.' },
  ] },
  { label: 'Manuals', icon: BookOpen, to: '/app/manual', note: 'User manual and the Zerodha / API connection guide — readable on screen or as PDF.' },
  { label: 'Settings', icon: Settings, to: '/app/settings', note: 'Kite connection, user & feature assignment (Admin), backups, preferences.' },
]

/* Routed pages that are not in the menu (opened from the account menu etc.) */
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

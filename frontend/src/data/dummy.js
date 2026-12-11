/*
  Garuda Pro — DUMMY data for the phase-1 design only.
  Every number here is made up and the dashboard shows a "Dummy data" badge.
  Each widget gets wired to live data later, one at a time, as the owner says.
*/

export const DESKS = [
  { id: 'admin', name: 'Admin Desk', logo: '/namam.svg' },
  { id: 'me', name: 'My Desk', initial: 'M', color: 'bg-violet' },
  { id: 'user1', name: 'Trader One', initial: 'T', color: 'bg-success' },
  { id: 'user2', name: 'Trader Two', initial: 'T', color: 'bg-ink' },
]

export const INDICES = [
  { nm: 'NIFTY 50', px: 24518.9, ch: 142.3, pct: 0.58 },
  { nm: 'BANK NIFTY', px: 52140.2, ch: -186.5, pct: -0.36 },
  { nm: 'FIN NIFTY', px: 23310.7, ch: 88.4, pct: 0.38 },
  { nm: 'NIFTY MIDCAP', px: 58720.1, ch: 410.9, pct: 0.7 },
  { nm: 'SENSEX', px: 80489.9, ch: 465.2, pct: 0.58 },
  { nm: 'NIFTY IT', px: 40120.5, ch: -220.1, pct: -0.55 },
]

export const VIX = { value: 13.42, ch: -0.38, pct: -2.75, low52: 10.1, high52: 23.9 }
export const PCR = { value: 1.18, expiry: '18 Dec 2026', strikes: 21 }
export const BREADTH = { adv: 63, dec: 35, unch: 2, universe: 'of 100 Nifty 100 stocks' }

export const GAINERS = [
  { sym: 'TATAMOTORS', ltp: 982.15, pct: 3.91 },
  { sym: 'ADANIENT', ltp: 3120.0, pct: 3.44 },
  { sym: 'HINDALCO', ltp: 678.9, pct: 2.97 },
  { sym: 'SBIN', ltp: 842.3, pct: 2.55 },
  { sym: 'LT', ltp: 3611.4, pct: 2.12 },
]
export const LOSERS = [
  { sym: 'HDFCLIFE', ltp: 612.4, pct: -3.62 },
  { sym: 'NESTLEIND', ltp: 2456.0, pct: -2.88 },
  { sym: 'CIPLA', ltp: 1502.7, pct: -2.41 },
  { sym: 'BRITANNIA', ltp: 4890.5, pct: -2.1 },
  { sym: 'DIVISLAB', ltp: 5720.0, pct: -1.76 },
]

export const PANCHANG = {
  city: 'Mumbai', tithi: 'Shukla Dwitiya', nakshatra: 'Mula',
  sunrise: '07:04', sunset: '18:02', rahuKaal: '10:57 – 12:20', festival: null,
}

// Market Trend — same recipe as the old app (starts at 50, breadth/NIFTY/PCR nudges)
export function computeTrend({ adv, dec }, niftyPct, pcr) {
  const advFrac = adv / (adv + dec)
  const b = Math.max(-30, Math.min(30, (advFrac - 0.5) * 60))
  const n = Math.max(-12, Math.min(12, niftyPct * 8))
  const p = Math.max(-8, Math.min(8, (pcr - 1) * 15))
  const score = Math.round(50 + b + n + p)
  const label = score >= 70 ? 'Bullish' : score >= 58 ? 'Mildly Bullish' : score > 42 ? 'Neutral' : score > 30 ? 'Mildly Bearish' : 'Bearish'
  return { score, label, parts: [`Breadth ${b >= 0 ? '+' : ''}${b.toFixed(1)}`, `NIFTY ${n >= 0 ? '+' : ''}${n.toFixed(1)}`, `PCR ${p >= 0 ? '+' : ''}${p.toFixed(1)}`] }
}

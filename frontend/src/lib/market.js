/* NSE session status in IST — ported from the old dashboard (pure clock maths,
   no data needed). From 3 Aug 2026: cash 9:15–3:30, F&O-stock closing auction
   3:15–3:35, F&O 9:15–3:40. Exchange holidays are not counted. */
const PRE = 9 * 60, OPEN = 9 * 60 + 15, CAS = 15 * 60 + 15, CASH = 15 * 60 + 30, CAS_END = 15 * 60 + 35, FNO = 15 * 60 + 40
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const gap = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`)

export function marketStatus(now = new Date()) {
  const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000)
  const day = ist.getDay(), mins = ist.getHours() * 60 + ist.getMinutes()
  const wk = day === 0 || day === 6
  const frac = (mins - OPEN) / (FNO - OPEN)
  if (!wk && mins >= OPEN && mins < CAS) return { state: 'open', label: 'Market open', sub: `Closing auction in ${gap(CAS - mins)}`, frac }
  if (!wk && mins >= CAS && mins < CASH) return { state: 'cas', label: 'Closing auction', sub: `Cash closes in ${gap(CASH - mins)}`, frac }
  if (!wk && mins >= CASH && mins < CAS_END) return { state: 'cas', label: 'Auction matching', sub: 'Official close being set', frac }
  if (!wk && mins >= CAS_END && mins < FNO) return { state: 'fno', label: 'F&O only', sub: `F&O closes in ${gap(FNO - mins)}`, frac }
  if (!wk && mins >= PRE && mins < OPEN) return { state: 'pre', label: 'Pre-open', sub: `Opens in ${gap(OPEN - mins)}`, frac: 0 }
  let add = !wk && mins < PRE ? 0 : 1
  for (let i = 0; i < 7; i++) { const d = (day + add) % 7; if (d !== 0 && d !== 6) break; add++ }
  const when = add === 0 ? 'today' : add === 1 ? 'tomorrow' : DAY[(day + add) % 7]
  return { state: 'closed', label: 'Market closed', sub: `Opens ${when} at 9:15 AM`, frac: 1 }
}

/* The trading day on one line, 9:15–3:40 IST (`label` = shown under the bar). Windows are the team's scan
   routine (first scan 9:45–10:00, second only after a stop loss 12:15–12:45,
   no new entry after 2:30). */
export const DAY_START = OPEN, DAY_END = FNO
export const DAY_MARKS = [
  { at: OPEN, label: '9:15', name: 'Market opens' },
  { at: 9 * 60 + 30, label: '', name: 'Opening range set' },
  { at: 9 * 60 + 45, end: 10 * 60, label: '', name: 'First scan window', window: true },
  { at: 12 * 60 + 15, end: 12 * 60 + 45, label: '12:15', name: 'Second scan window (only after a stop loss)', window: true },
  { at: 14 * 60 + 30, label: '2:30', name: 'No new entry after this' },
  { at: CASH, label: '', name: 'Cash closes' },
  { at: FNO, label: '3:40', name: 'F&O closes' },
]
export function istMinutes(now = new Date()) {
  const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000)
  return ist.getHours() * 60 + ist.getMinutes() + ist.getSeconds() / 60
}
/* Inside a scan window → that window (minutes until it ends); else the next
   mark still ahead today (null after 3:40). */
export function nextMark(mins) {
  const w = DAY_MARKS.find((k) => k.window && k.at <= mins && mins < k.end)
  if (w) return { ...w, now: true, in: gap(Math.ceil(w.end - mins)) }
  const m = DAY_MARKS.find((k) => k.at > mins)
  return m ? { ...m, in: gap(Math.ceil(m.at - mins)) } : null
}

export const inr = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const sign = (n) => (n >= 0 ? '+' : '')

// Market Trend — same recipe as the old app (starts at 50, breadth/NIFTY/PCR nudges)
export function computeTrend({ adv, dec }, niftyPct, pcr) {
  const advFrac = adv / (adv + dec)
  const b = Math.max(-30, Math.min(30, (advFrac - 0.5) * 60))
  const n = Math.max(-12, Math.min(12, niftyPct * 8))
  const p = pcr == null ? 0 : Math.max(-8, Math.min(8, (pcr - 1) * 15))
  const score = Math.round(50 + b + n + p)
  const label = score >= 70 ? 'Bullish' : score >= 58 ? 'Mildly Bullish' : score > 42 ? 'Neutral' : score > 30 ? 'Mildly Bearish' : 'Bearish'
  return { score, label, parts: [`Breadth ${b >= 0 ? '+' : ''}${b.toFixed(1)}`, `NIFTY ${n >= 0 ? '+' : ''}${n.toFixed(1)}`, pcr == null ? 'PCR not available (left out)' : `PCR ${p >= 0 ? '+' : ''}${p.toFixed(1)}`] }
}

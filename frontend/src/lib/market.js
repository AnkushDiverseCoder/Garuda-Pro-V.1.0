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

export const inr = (n) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const sign = (n) => (n >= 0 ? '+' : '')

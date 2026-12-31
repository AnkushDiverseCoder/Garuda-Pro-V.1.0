import { useEffect, useState } from 'react'
import { req } from '@/lib/api'
import { refreshShared, useShared } from './useShared'
import { ALL_PAIRS, ENTRY_PAIRS } from './useEntryScan'

/*
  My Analysis → Part 3 "My Stocks" (owner, 18 Dec 2026) — the ONE place this logic lives
  (server: backend/my_stocks.py). Each person keeps the stocks they bought; after the close
  the server works out one next step per stock with the tested Part 2 exit rules.
  Moving the stop to cost at 1:1 and booking half at 1:3 were tested and LOWERED profit,
  so 1:1 and 1:3 are information only (backtests/myanalysis_bt/part3_stop_bt.py).
*/
export const pairOf = (key) => ALL_PAIRS.find((p) => p.key === key) || ENTRY_PAIRS[1]

const rs = (v) => (v == null ? '—' : `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`)
export const dayText = (t) => {
  if (!t) return '—'
  const d = new Date(t.length > 10 ? t : `${t}T00:00:00`)
  const s = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })
  return t.length > 10 ? `${s} ${t.slice(11, 16)}` : s
}

/* Plain words on where the higher momentum and the weekly trend stand, and which exit applies —
   so "Hold" always says the real reason (owner, 18 Dec 2026: ITC monthly STARTED + weekly trend down). */
export function holdFacts(r, c, p) {
  if (p.key === 'gfs') {
    const f = c.family || {}
    return `Family Agrees trade (RSI ${r.rsi || 9}): Grandfather ${f.gf ?? '—'}, Father ${f.f ?? '—'}, Son ${f.son ?? '—'}. Exit if the stop is hit or the closed week's RSI falls below 60; 1:3 and 1:5 are information only.`
  }
  if (p.key === 'rev') return 'Early Reversal trade (daily chart): the exits are the stop (the panic low) and the 1:5 target; 1:3 is noted on the way. In the test, a trade still open after 120 trading days was closed at that day\'s price.'
  const hi = p.hi.toLowerCase()
  const out = []
  if (c.htf_short) {
    out.push(`The ${hi} Slow line needs about 2 years of price history; this stock has only ${c.htf_candles} ${hi} candles, so the ${hi} exit cannot be checked yet.`)
  } else if (c.htf === 'confirmed') out.push(`${p.hi} momentum is CONFIRMED (above 50).`)
  else if (c.htf === 'started') out.push(`${p.hi} momentum is STARTED — turning up, but still below 50.`)
  else if (c.htf === 'down') out.push(`${p.hi} Fast and Signal are below 50.`)
  else if (c.htf === 'mixed') out.push(`${p.hi} momentum has no clear order yet.`)
  if (!c.htf_short) {
    out.push(c.landed
      ? `Exit if ${hi} Fast and Signal both fall below 50.`
      : `This trade began with ${hi} momentum below 50, so (as in the test) the exit is a turn down — Fast below Signal below Slow — until Fast and Signal have been above 50.`)
  }
  if (c.weekly === 'BULLISH') out.push('The weekly trend is up.')
  else if (c.weekly === 'MIXED') out.push('The weekly trend is mixed — it becomes an exit only if it turns down.')
  else if (c.weekly === 'BEARISH') out.push(c.armed
    ? 'The weekly trend is down.'
    : 'The weekly trend was already down when this trade began; as in the test, it becomes an exit only after it recovers and then turns down again.')
  return out.join(' ')
}

/* The next step: label, tone, Why (plain words) and Learn (what it means, why it matters). */
export const STEPS = {
  exit_stop: {
    label: 'Exit — stop hit', tone: 'danger', action: true,
    why: (r, c) => `On ${dayText(c.step_date)} the price came down to your stop ${rs(r.stop)}. The plan says exit. ${r.stop >= r.price
      ? `Selling near the stop still keeps a profit of about ${rs((r.stop - r.price) * r.left)} on your buy price.`
      : `Accept this loss of about ${rs((r.price - r.stop) * r.left)}.`}`,
    learn: 'A stop is the price where your reason for buying is proven wrong. Waiting for the price to come back is how a small, planned loss turns into a big one. The tested results already count every stop as a loss.',
  },
  exit_htf: {
    label: 'Exit — higher momentum below 50', tone: 'danger', action: true,
    why: (r, c, p) => `On ${dayText(c.step_date)} the ${p.hi.toLowerCase()} momentum Fast and Signal lines both fell below 50. The bigger trend has lost its strength. Exit, and use the money for a new Strong stock with an ENTRY in Part 2.`,
    learn: 'Momentum below 50 means sellers now control the bigger timeframe. In the test this was the exit that kept the most profit. It is also the moment when a wave count is usually complete, so it is a good time to move to a fresh stock.',
  },
  exit_trend: {
    label: 'Exit — weekly trend turned down', tone: 'danger', action: true,
    why: (r, c) => `On ${dayText(c.step_date)} the weekly trend turned down: the price closed below the weekly 200 EMA and the weekly trend line turned down.`,
    learn: 'When the weekly trend turns down, the tide is going out for this stock. In the test, leaving here protected profit more often than it cut it.',
  },
  exit_father: {
    label: 'Exit — weekly RSI (the Father) below 60', tone: 'danger', action: true,
    why: (r, c) => `On ${dayText(c.step_date)} the closed week's RSI ${r.rsi || 9} fell below 60. The Father no longer agrees, so the plan says exit.`,
    learn: 'Family Agrees holds while the weekly trend stays strong. In the test, leaving when the weekly RSI fell below 60 kept more profit than selling at a fixed target.',
  },
  book5: {
    label: 'Book the profit — 1:5 reached', tone: 'success', action: true,
    why: (r, c) => `On ${dayText(c.step_date)} the price reached 1:5 (${rs(r.t5)}), five times the money you risked. Book the profit.`,
    learn: 'A 1:5 trade pays for four losing trades. In the test, the 1:5 exit was one of the main sources of profit. Booking here keeps the gain safe.',
  },
  hold_resting: {
    label: 'Hold — resting, not a sell', tone: 'sand', action: false,
    why: (r, c, p) => `The ${p.hi.toLowerCase()} momentum turned down, but Fast and Signal are still above 50. This is a rest, not a sell. ${holdFacts(r, c, p)} Keep your stop at ${rs(r.stop)}.`,
    learn: 'Strong stocks rest often on the way up. In the test, selling at every rest earned much less than holding until momentum fell below 50.',
  },
  hold_below: {
    label: 'Hold — below your buy price', tone: 'muted', action: false,
    why: (r, c, p) => `The price is below your buy price ${rs(r.price)}, but the stop ${rs(r.stop)} is not hit and no exit rule has fired. ${holdFacts(r, c, p)} Hold, with the stop at ${rs(r.stop)}.`,
    learn: 'Never buy more to bring your average price down. If the plan is wrong, the stop takes you out with a small loss. Averaging down turns a small loss into a large one.',
  },
  hold: {
    label: 'Hold', tone: 'neutral', action: false,
    why: (r, c, p) => `No exit rule has fired and the stop ${rs(r.stop)} is not hit. ${holdFacts(r, c, p)} Hold, with the stop at ${rs(r.stop)}.`,
    learn: 'Most of the profit in the test came from a few trades held for a long time. Holding while the rules say “hold” is how those trades happen.',
  },
}

export const HTF_WORDS = { confirmed: 'CONFIRMED', started: 'STARTED', down: 'below 50', resting: 'resting above 50', mixed: 'not ready', none: 'no data' }

/* Held stock that stopped being Strong in Part 1 (owner, 19 Dec 2026; server my_stocks._strong_watch).
   Information, not a sell rule: the chart rules still decide the exit, but no add-on. */
const GRADE = { watch: 'Watchlist', avoid: 'Avoid', investable: 'Strong company' }
export const strongLostText = (r) => r.strong_lost
  && `No longer a Strong company since ${dayText(r.strong_lost.date)} — Part 1 now says ${GRADE[r.strong_lost.grade] || 'it is not in the list'}. The chart rules still decide the exit (selling on a grade drop was never tested), but do not buy more, and look at why in Part 1.`

/* Long-term (LTCG) date (owner, 19 Dec 2026). Listed shares held MORE than 12 months are long-term:
   tax on the profit 12.5% instead of 20% short-term (rates from 23 Jul 2024; the ₹1.25 lakh yearly
   long-term exemption is left out). Each row (an add-on, the MTF part) has its own buy date.
   Returns { date, days, long, extra } — extra = about how much more tax a sale today costs. */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export function ltcgInfo(r) {
  if (!r.buy_date || r.closed) return null
  const b = new Date(`${r.buy_date.slice(0, 10)}T00:00:00`)
  const lt = new Date(b.getFullYear() + 1, b.getMonth(), b.getDate() + 1)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const days = Math.round((lt - today) / 86400000)
  const gain = r.price_now != null ? (r.price_now - r.price) * (r.left ?? r.qty) : 0
  return { date: iso(lt), days, long: days <= 0, extra: days > 0 && gain > 0 ? gain * 0.075 : 0 }
}

export function ltcgNote(r) {
  const t = ltcgInfo(r)
  if (!t) return ''
  if (t.long) return `Long-term for tax since ${dayText(t.date)} — profit taxed at 12.5% (not 20%).`
  let s = `Short-term for tax: long-term from ${dayText(t.date)} (${t.days} day${t.days === 1 ? '' : 's'} away).`
  if (t.extra > 0) s += ` Selling today costs about ${rs(Math.round(t.extra))} more tax on the profit (20% instead of 12.5%).`
  if (STEPS[r.check?.step]?.action && t.extra > 0) s += ' The next step says exit — follow it; waiting for the tax date risks more than the tax saves.'
  return s
}

/* Notes under the next step (information only). */
export function stepNotes(r) {
  const c = r.check || {}
  const n = []
  if (r.old) n.push(`Old holding — the rules started on ${dayText(r.track_from)}${r.start_price ? ` at ${rs(r.start_price)}` : ''}; your buy price ${rs(r.price)} is used only for P&L.`)
  if (r.funding === 'mtf') n.push('Bought with MTF (Zerodha margin funding) — interest is charged every day, so a slow trade costs more, and a fall hurts more.')
  if (c.htf === 'down' && !c.landed && !c.htf_short) n.push(`${pairOf(r.pair).hi} momentum is below 50 and not turning up — in Part 2 this is “stay away” (no new buying). The tested rules never bought in this state, so holding here is your call.`)
  if (c.htf_short && r.pair === 'mw') n.push('Short price history — think about guiding it with Weekly → Daily (Edit) until it has about 2 years of monthly candles.')
  if (r.pair === 'd75') n.push('Daily → 75 min was NOT tested — use extra care.')
  if (r.pair === 'gfs') n.push(`Family Agrees on RSI ${r.rsi || 9} — the exit follows the weekly RSI, not a fixed target. Most trades end at the stop; the profit comes from the few that run.`)
  if (r.pair === 'rev') n.push('Early Reversal: the main trend was still down when it was bought — keep it small (33%) and respect the stop.')
  if (r.strong_lost) n.push(strongLostText(r))
  else if (!r.strong) n.push('Not a Strong company — the rules were tested on Strong companies only.')
  if (ltcgNote(r)) n.push(ltcgNote(r))
  if (c.results_soon) n.push(`Results on ${dayText(c.results)} — prices can jump either way around results.`)
  if (c.slow) n.push('Slow trade — the target has not been reached for a long time. The test showed a forced time exit lowers profit, so the decision is yours.')
  if (c.hit1) n.push(`1:1 (${rs(r.t1)}) was reached on ${dayText(c.hit1)}. Information only — moving the stop to cost here lowered profit in the test.`)
  if (c.hit3) n.push(`1:3 (${rs(r.t3)}) was reached on ${dayText(c.hit3)}. Information only — booking half here lowered profit in the test.`)
  return n
}

export function useMyStocks(member = '') {
  const r = useShared(`analysis:mystocks:${member}`, () => req(`/api/analysis/mystocks${member ? `?member=${encodeURIComponent(member)}` : ''}`))
  const d = r.data || {}
  const building = !!d.building
  useEffect(() => {
    if (!building) return undefined
    const id = setTimeout(() => r.reload({ quiet: true }), 3000)
    return () => clearTimeout(id)
  }, [building, d, r.reload]) // eslint-disable-line react-hooks/exhaustive-deps

  const [note, setNote] = useState('')
  const check = async () => {
    setNote('')
    const res = await req('/api/analysis/mystocks/check', { method: 'POST', body: '{}' })
    if (res && !res.started && res.note) setNote(res.note)
    await r.reload({ quiet: true })
  }
  const run = async (p) => { const res = await p; await r.reload({ quiet: true }); return res }
  return {
    state: r.state, error: r.error || '', note: note || d.error || '', building, done: d.done || 0, total: d.total || 0,
    rows: d.rows || [], totals: d.totals || {}, people: d.people || [], checkedAt: d.checked_at || '', check,
    reload: r.reload,
    sell: (id, body) => run(req(`/api/analysis/mystocks/${id}/sell`, { method: 'POST', body: JSON.stringify(body) })),
    remove: (id) => run(req(`/api/analysis/mystocks/${id}`, { method: 'DELETE' })),
  }
}

/* Candles of the guiding timeframe + higher momentum lines for the stock page charts. */
export function useStockChart(id, member = '') {
  const r = useShared(`analysis:mystock-chart:${id}:${member}`, () => req(`/api/analysis/mystocks/${id}/chart${member ? `?member=${encodeURIComponent(member)}` : ''}`))
  const d = r.data && !r.data._error && !r.data._offline ? r.data : null
  return { state: r.state, data: d }
}

/* Part 3B: option idea + my recorded option legs for one stock (live prices from Kite). */
export function useStockOptions(id, member = '', enabled = true) {
  const r = useShared(`analysis:mystock-opt:${id}:${member}`, () => req(`/api/analysis/mystocks/${id}/options${member ? `?member=${encodeURIComponent(member)}` : ''}`), { enabled })
  const d = r.data && !r.data._error && !r.data._offline ? r.data : null
  return { state: r.state, data: d, reload: r.reload }
}

async function legCall(id, url, method, body) {
  const res = await req(url, { method, body: body ? JSON.stringify(body) : undefined })
  if (!res || res._offline) return { error: 'The Garuda server is not reachable.' }
  if (res._error) return { error: 'Could not save — please try again.' }
  if (!res.error) { refreshShared(`analysis:mystock-opt:${id}:`); refreshShared(`analysis:mystock:${id}:`); refreshShared('analysis:mystocks:') }
  return res
}
/* record an option leg (sold call / bought put), close it, or remove it */
export const saveLeg = (id, body) => legCall(id, `/api/analysis/mystocks/${id}/legs`, 'POST', body)
export const closeLeg = (id, lid, body) => legCall(id, `/api/analysis/mystocks/${id}/legs/${lid}/close`, 'POST', body)
export const deleteLeg = (id, lid) => legCall(id, `/api/analysis/mystocks/${id}/legs/${lid}`, 'DELETE')

export function useMyStock(id, member = '') {
  const r = useShared(`analysis:mystock:${id}:${member}`, () => req(`/api/analysis/mystocks/${id}${member ? `?member=${encodeURIComponent(member)}` : ''}`))
  return { state: r.state, error: r.error, data: r.data, reload: r.reload }
}

/* Short company card: sector, size, market cap, PE, 52-week range, board meetings, corporate actions. */
export function useCompanyInfo(symbol) {
  const r = useShared(`analysis:company:${symbol}`, () => (symbol ? req(`/api/analysis/company/${encodeURIComponent(symbol)}`) : null))
  const d = r.data && !r.data._error && !r.data._offline && !r.data.error ? r.data : null
  return { state: r.state, info: d }
}

/* Shareholding by quarter, 5 years of sales / profit / dividend, peers (information only). */
export function useCompanyMore(symbol) {
  const r = useShared(`analysis:company-more:${symbol}`, () => (symbol ? req(`/api/analysis/company/${encodeURIComponent(symbol)}/more`) : null))
  const d = r.data && !r.data._error && !r.data._offline && !r.data.error ? r.data : null
  return { state: r.state, more: d }
}

/* Add or edit one stock. Returns { row } or { error }. */
export async function saveMyStock(body, id) {
  const res = await req(`/api/analysis/mystocks${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) })
  if (!res || res._offline) return { error: 'The Garuda server is not reachable.' }
  if (res._error) return { error: 'Could not save — please try again.' }
  if (!res.error) { refreshShared('analysis:mystocks:'); if (id) refreshShared(`analysis:mystock:${id}:`) }
  return res
}

/* My own Zerodha holdings, cash and MTF apart, to add as old holdings. */
export const loadZerodhaHoldings = () => req('/api/analysis/mystocks/zerodha')

export const suggestStop = (symbol, pair) =>
  req(`/api/analysis/mystocks/suggest?symbol=${encodeURIComponent(symbol)}&pair=${pair}`)

import { pairOf, STEPS, dayText, ltcgInfo } from './useMyStocks'

/*
  "What to do now" table of a bought stock (owner, 31 Dec 2026) — the ONE place this logic lives.
  It adds no new rule: it only puts the tested next step (server my_stocks.check_row), the add-on rule
  and the option ideas (server option_ideas.py) side by side, each with what would change it.
  Pure: actionBoard(data of useMyStock, data of useStockOptions) → { rows, watch, asOf }.
  state: now = do it · on = already in place · ready = be ready · no = not now · na = not possible.
*/
const num = (v, d = 2) => Number(v).toLocaleString('en-IN', { maximumFractionDigits: d })
const rs = (v, d = 2) => (v == null ? '—' : `₹${num(v, d)}`)
const signed = (v) => `${v < 0 ? 'loss' : 'profit'} of about ${rs(Math.abs(v), 0)}`
const shares = (n) => `${num(n, 0)} share${n === 1 ? '' : 's'}`
const midnight = (t) => new Date(`${t.slice(0, 10)}T00:00:00`)
const daysTo = (t) => { const a = new Date(); a.setHours(0, 0, 0, 0); return Math.round((midnight(t) - a) / 86400000) }
const inDays = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`)
const RANK = { now: 0, on: 1, ready: 2, no: 3, na: 4 }

const NEAR_STOP = 3         // % above the stop that counts as "be ready"
const NEAR_LINE = 3         // momentum points above the exit line
const BIG_SHARE = 25        // % of all bought stocks — pointed out only with 5 stocks or more
const RESULT_DAYS = 10

/* the exit line that is not a price: [short words, how near it is, or null] */
function exitLine(r, c, p) {
  if (p.key === 'gfs') {
    const f = c.family?.f
    return { text: `the closed week's RSI ${r.rsi || 9} falls below 60${f != null ? ` (now ${num(f, 1)})` : ''}`, gap: f != null ? f - 60 : null }
  }
  if (p.key === 'rev') return null
  const hi = p.hi.toLowerCase()
  const l = c.htf_lines
  if (c.htf_short) return { text: 'the weekly trend turns down', gap: null }
  if (!c.landed) return { text: `${hi} momentum turns down again, or the weekly trend turns down`, gap: null }
  const top = l && l.R != null && l.G != null ? Math.max(l.R, l.G) : null   // both lines must be below 50
  return { text: `${hi} Fast and Signal both fall below 50${top != null ? ` (now ${num(l.R, 1)} and ${num(l.G, 1)})` : ''}, or the weekly trend turns down`, gap: top != null ? top - 50 : null }
}

export function actionBoard(data, opt, optState = '') {
  const r = data?.row
  if (!r || r.closed) return null
  const c = r.check || {}, p = pairOf(r.pair), tg = data.tags || {}, idea = opt?.idea || {}
  const px = r.price_now, left = r.left
  const checked = !!c.step
  const target = p.key !== 'gfs' ? r.t5 : null            // Family Agrees: 1:5 is information only
  const atStop = px != null && px <= r.stop
  const atTarget = px != null && target != null && px >= target
  const stepExit = !!STEPS[c.step]?.action
  const booking = c.step === 'book5' || (!stepExit && !atStop && atTarget)
  const exit = stepExit || atStop || atTarget
  const line = checked ? exitLine(r, c, p) : null
  const pnlNow = px != null ? (px - r.price) * left : null
  const pnlStop = (r.stop - r.price) * left
  const stopGap = px ? (px - r.stop) / px * 100 : null
  const rows = []

  // 1. hold
  rows.push({
    key: 'hold', label: 'Hold', badge: exit ? '' : checked ? 'Yes, hold' : 'Waiting', state: exit ? 'no' : checked ? 'now' : 'on',
    text: exit ? 'An exit rule has fired — see the exit line.'
      : checked ? `No exit rule has fired. Keep all ${shares(left)}${pnlNow != null ? ` — now a ${signed(pnlNow)}` : ''}.`
        : 'Appears after the next check (after the close, with Zerodha connected).',
    change: exit ? '' : 'Until one of the lines below says “Do it now”.',
  })

  // 2. full exit / book the profit
  const near = !exit && ((stopGap != null && stopGap <= NEAR_STOP) || (line?.gap != null && line.gap <= NEAR_LINE))
  rows.push({
    key: 'exit', label: booking ? 'Book the full profit' : 'Full exit', state: exit ? 'now' : near ? 'ready' : 'no',
    text: exit
      ? `${stepExit ? STEPS[c.step].label : atStop ? `The price ${rs(px)} is at or below your stop ${rs(r.stop)}` : `The price reached 1:5 (${rs(r.t5)})`}. Sell ${shares(left)}${pnlNow != null ? ` — a ${signed(pnlNow)} at today's price` : ''}.`
      : near ? (stopGap != null && stopGap <= NEAR_STOP ? `The price is only ${num(stopGap, 1)}% above the stop.` : 'Momentum is close to the exit line.') + ` If the stop hits: a ${signed(pnlStop)}.`
        : `If the stop hits: a ${signed(pnlStop)} on your buy price.`,
    change: exit ? '' : `Stop ${rs(r.stop)} is hit${line ? `, or ${line.text}` : ''}${target ? `. Book it all at 1:5, ${rs(target)}` : ''}.`,
  })

  // 3. part profit / part exit
  const pf = data.portfolio || {}
  const big = pf.stocks >= 5 && pf.share > BIG_SHARE && px
  const trim = big ? Math.min(left, Math.ceil((pf.stock_value - pf.value * BIG_SHARE / 100) / px)) : 0
  rows.push({
    key: 'part', label: pnlNow != null && pnlNow < 0 ? 'Part exit' : 'Part profit', state: exit ? 'no' : big ? 'ready' : 'no',
    text: exit ? 'The plan says sell all, not a part.'
      : big ? `This stock is ${num(pf.share, 0)}% of all your bought stocks. Selling about ${shares(trim)} (${rs(trim * px, 0)}) brings it to ${BIG_SHARE}%.`
        : `Not needed. In the test, booking half at 1:3 lowered the profit.${pf.stocks > 1 && pf.share != null ? ` This stock is ${pf.share < 1 ? 'under 1' : num(pf.share, 0)}% of your bought stocks.` : ''}`,
    change: exit || big ? '' : `If this one stock grows above ${BIG_SHARE}% of your bought stocks (with 5 or more stocks).`,
  })

  // 4. average / add
  const a = r.addon_box
  const canAdd = p.key !== 'gfs' && p.key !== 'rev'
  const strong = r.strong && !r.strong_lost
  const add = !exit && a?.allowed
  rows.push({
    key: 'add', label: 'Average / add', state: add ? 'now' : 'no',
    text: exit ? 'Never add to a stock that is in exit.'
      : add ? `A fresh buy signal at ${rs(a.price)}, above your average ${rs(a.avg)}. Buy ${a.kind === 'small' ? 'half your normal amount' : 'your normal amount'} with its own stop ${rs(a.stop)}.`
        : a ? a.why
          : !strong ? 'Not a Strong company now — do not buy more.'
            : px != null && px < r.price ? `The price is below your buy price ${rs(r.price)}. Never average down.` : 'No fresh buy signal now.',
    change: exit || add ? '' : !canAdd ? 'Adding was not tested for this type of trade — keep the one buy.'
      : !strong ? 'Only if Part 1 marks it Strong again and Part 2 gives a fresh ENTRY.'
        : 'Only on a fresh Part 2 ENTRY above your average price — never while it is falling.',
  })

  // 5–6. options on the shares
  const legs = (opt?.legs || []).filter((l) => !l.closed)
  const put = legs.find((l) => l.side === 'buy' && l.type === 'PE'), call = legs.find((l) => l.side === 'sell' && l.type === 'CE')
  const lot = idea.lot || tg.lot, held = data.held_total ?? left
  const fno = idea.fno ?? tg.fno
  const lotShort = lot && held < lot
  const block = !fno ? 'Not an F&O stock, so no options.' : lotShort ? `You hold ${shares(held)}; 1 lot is ${num(lot, 0)} — ${num(lot - held, 0)} short.` : ''
  const noPrice = idea.error || (opt ? '' : optState === 'loading' ? 'Reading live option prices…' : 'Live option prices are not available just now.')
  const resDays = c.results ? daysTo(c.results) : null
  const results = resDays != null && resDays >= 0 && resDays <= RESULT_DAYS
  const P = idea.protect, C = idea.income
  const putText = P ? `${num(P.strike)} PE costs about ${rs(P.price * idea.qty, 0)} (${num(P.price / idea.spot * 100, 1)}%) and covers a fall below ${num(P.strike)} till ${dayText(idea.expiry)}.`
    : noPrice || 'No put with a fair price and enough trading right now.'
  const legText = (l, word) => `${word} ${num(l.strike)} ${l.type} till ${dayText(l.expiry)}${l.pnl != null ? ` — now a ${signed(l.pnl)}` : ''}.`
  const legAct = (l) => (l.next || []).filter((g) => g.kind !== 'info')

  if (put) {
    const act = legAct(put)
    rows.push({ key: 'protect', label: 'Protect (buy put)', state: act.length ? 'ready' : 'on', text: legText(put, 'In place: bought'), change: act.map((g) => g.text).join(' ') || `The fall below ${num(put.strike)} is covered till expiry.` })
  } else if (block) {
    rows.push({ key: 'protect', label: 'Protect (buy put)', state: 'na', text: block, change: `Your protection is the stop ${rs(r.stop)}.` })
  } else {
    rows.push({
      key: 'protect', label: 'Protect (buy put)', state: exit && !booking ? 'ready' : results ? 'ready' : 'no',
      text: exit && !booking ? `Only if you want to keep the shares instead of selling: ${putText}`
        : results ? `Results ${inDays(resDays)} (${dayText(c.results)}). ${putText}` : `Not needed now — the stop protects you. ${putText}`,
      change: exit || results ? 'Optional insurance: the cost is lost if the price does not fall.' : `Before results or a risky event${c.results && resDays > 0 ? ` (next results ${dayText(c.results)})` : ''}.`,
    })
  }

  if (call) {
    const act = legAct(call)
    rows.push({ key: 'income', label: 'Income (covered call)', state: act.length ? 'now' : 'on', text: act.length ? act.map((g) => g.text).join(' ') : legText(call, 'In place: sold'), change: act.length ? legText(call, 'You sold') : 'Buy it back at 80% of the premium earned, or when buying momentum is back.' })
  } else if (block) {
    rows.push({ key: 'income', label: 'Income (covered call)', state: 'na', text: block, change: lotShort && fno ? `Possible with ${num(lot, 0)} shares or more.` : '' })
  } else {
    const rest = !exit && idea.kind === 'call'
    rows.push({
      key: 'income', label: 'Income (covered call)', state: rest ? 'ready' : 'no',
      text: rest ? (C ? `The stock is resting. Selling the ${num(C.strike)} CE earns about ${rs(C.price * idea.qty, 0)} till ${dayText(idea.expiry)}; above ${num(C.strike)} the shares are sold.` : noPrice || 'The stock is resting, but no call has a fair price right now.')
        : exit ? 'Follow the exit first.' : idea.kind === 'collar' ? 'The stock is weak — a call alone does not stop a fall.' : !checked ? 'Appears after the next check.' : noPrice || 'A strong rise — a sold call would cap it.',
      change: rest ? 'Optional. It limits a big rise and does not protect a fall; the stop still applies.' : exit ? '' : 'When the stock rests or the weekly trend is mixed.',
    })
  }

  rows.sort((x, y) => RANK[x.state] - RANK[y.state])   // stable: what to do first, on top
  return { rows, watch: watchNext(r, c, { px, target, line, legs, exit }), asOf: c.as_of || '', fresh: r.fresh }
}

/* the nearest price and the nearest date that can change the table */
function watchNext(r, c, { px, target, line, legs, exit }) {
  if (exit) return ''
  const out = []
  if (px) {
    const dn = (px - r.stop) / px * 100, up = target ? (target - px) / px * 100 : null
    out.push(up != null && up < dn ? `1:5 at ${rs(target)} is ${num(up, 1)}% above` : `stop ${rs(r.stop)} is ${num(dn, 1)}% below`)
  }
  if (line?.gap != null && line.gap > 0 && line.gap <= 10) out.push(`momentum is ${num(line.gap, 1)} points above the exit line`)
  const t = ltcgInfo(r)
  const dates = [c.results && { d: c.results, w: 'results' }, ...legs.map((l) => ({ d: l.expiry, w: `${num(l.strike)} ${l.type} expiry` })),
    t && !t.long && t.days <= 45 && { d: t.date, w: 'long-term tax date' }].filter((x) => x && daysTo(x.d) >= 0).sort((x, y) => x.d.localeCompare(y.d))
  if (dates[0]) out.push(`${dates[0].w} on ${dayText(dates[0].d)} (${inDays(daysTo(dates[0].d))})`)
  const s = out.join(' · ')
  return s && s[0].toUpperCase() + s.slice(1)
}

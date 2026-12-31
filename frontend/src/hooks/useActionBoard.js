import { pairOf, STEPS, dayText, ltcgInfo, ltcgNote } from './useMyStocks'
import { balance, levelsAbove, levelsBelow, pick, signals } from '@/lib/stockReasons'

/*
  "What to do now" table of a bought stock (owner, 31 Dec 2026) — the ONE place this logic lives.
  It adds no new rule: it only puts the tested next step (server my_stocks.check_row), the add-on rule
  and the option ideas (server option_ideas.py) side by side, each with what would change it.
  Pure: actionBoard(data of useMyStock, data of useStockOptions, its state, extra) → { rows, watch, asOf }.
  Every row also carries `steps` (exactly what to do) and `groups` (the reasons, from lib/stockReasons.js).
  extra = { facts, company, more, quality }: EMA, RSI, Fibonacci, wave guide, company and events — they explain
  the action, they never change it.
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

export function actionBoard(data, opt, optState = '', extra = {}) {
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

  explain(rows, { r, c, p, px, left, line, exit, booking, stepExit, atStop, target, pf, a, add, strong, held, put, call, P, C, idea, block, lot, results, resDays, pnlStop, near,
    facts: extra.facts, sig: signals({ r, c, p, tags: tg, ...extra }) })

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

/* What to do exactly, and why — for every row. Rule reasons first; chart and company facts after them. */
function explain(rows, k) {
  const { r, c, p, px, left, line, exit, booking, stepExit, atStop, target, pf, a, add, strong, held, put, call, P, C, idea, block, results, resDays, pnlStop, near, facts, sig } = k
  const row = (key) => rows.find((x) => x.key === key)
  const rule = (text) => ({ src: 'Rule', side: 'rule', text })
  const good = pick(sig, 'up'), bad = pick(sig, 'down'), info = pick(sig, 'info')
  const pct = (v) => (px ? `${num(Math.abs(v / px - 1) * 100, 1)}%` : '')
  const set = (key, steps, groups) => Object.assign(row(key), { steps: steps.filter(Boolean), groups: groups.filter((g) => g && g.items.length) })
  const below = levelsBelow({ r, px, facts }), above = levelsAbove({ r, px, facts, target })
  const more = held > left ? ` This is only for these ${shares(left)}; your other buys of ${r.symbol} have their own stop.` : ''

  // hold
  set('hold', exit ? ['Do not hold on in hope. Follow the exit line.'] : [
    `Keep all ${shares(left)}. Do not sell only because the price moves up or down for a few days.`,
    `Keep a stop-loss sell order (GTT) in Zerodha at ${rs(r.stop)}.${more}`,
    target ? `Sell all when the price reaches ${rs(target)} (1:5).` : 'There is no fixed target. Stay in while the weekly RSI is 60 or more.',
    'Look at this table once a day after the close. Nothing to do during market hours.',
  ], [
    { title: exit ? 'Why not to hold' : 'Why hold', items: exit ? [rule(STEPS[c.step]?.action ? `${STEPS[c.step].label}.` : atStop ? `The price is at or below the stop ${rs(r.stop)}.` : 'The 1:5 target is reached.'), ...bad]
      : [...(c.step ? [rule(`No exit rule has fired: the stop is ${pct(r.stop)} below${line?.gap > 0 ? ` and momentum is ${num(line.gap, 1)} points above its exit line` : ''}.`)] : []), ...balance(sig), ...good] },
    !exit && { title: 'Be careful about', items: bad },
    !exit && { title: 'Other information', items: info },
  ])

  // full exit / book
  set('exit', exit ? [
    call && `First buy back the sold ${num(call.strike)} CE. Without the shares it has no cover.`,
    `Sell all ${shares(left)}${stepExit ? '. The rule fired on the closing price, so sell in the next market session' : ' now'}.${more}`,
    'Then cancel the stop-loss order (GTT) of these shares.',
    put && `Sell the ${num(put.strike)} PE also, if it still has value.`,
    booking ? 'Keep the money ready for the next fresh ENTRY in Part 2.' : 'Do not buy it back only because it bounces. Wait for a fresh ENTRY in Part 2.',
  ] : [
    'Do not sell today.',
    `Let the stop order at ${rs(r.stop)} do its work. Never move it lower.`,
    line && `After the close, check this line: ${line.text}. If it happens, sell all.`,
  ], exit ? [
    { title: booking ? 'Why book now' : 'Why exit', items: [rule(stepExit ? STEPS[c.step].why(r, c, p) : atStop ? `The price ${rs(px)} is at or below your stop ${rs(r.stop)}.` : `The price reached 1:5, ${rs(target)}.`),
      rule(STEPS[stepExit ? c.step : atStop ? 'exit_stop' : 'book5'].learn), ...(booking ? [] : bad)] },
    { title: booking ? 'Still strong — but the plan books here' : 'Good points — they do not cancel the exit', items: good },
    { title: 'Tax', items: ltcgNote(r) ? [{ src: 'Tax', side: 'info', text: ltcgNote(r) }] : [] },
  ] : [
    { title: near ? 'Why be ready' : 'Why not exit now', items: [rule(`The stop ${rs(r.stop)} is not hit (${pct(r.stop)} away)${line ? `, and the other exit has not happened: ${line.text}` : ''}. If the stop hits, the result is a ${signed(pnlStop)}.`), ...(near ? bad : [])] },
    { title: 'Levels below the price, nearest first', items: below },
  ])

  // part profit
  const big = row('part').state === 'ready'
  set('part', exit ? ['Sell all, not a part.'] : big ? [
    'This is your choice, for safety. It is not one of the tested rules.',
    'If you do it, sell on a strong day and reduce the quantity of the stop order also.',
  ] : ['Do not sell a part. Let the full quantity run until the exit line says so.'], [
    { title: big ? 'Why think about it' : 'Why not now', items: [
      rule('In the test, booking half at 1:3 lowered the total profit: a few big winners pay for many small losses.'),
      ...(pf.share != null ? [{ src: 'Weight', side: big ? 'down' : 'info', text: `This stock is ${pf.share < 1 ? 'under 1' : num(pf.share, 0)}% of your ${pf.stocks} bought stock${pf.stocks === 1 ? '' : 's'} (${rs(pf.stock_value, 0)} of ${rs(pf.value, 0)}).${big ? ' One bad result here would hurt the whole account.' : ''}` }] : []),
      ...sig.filter((x) => x.hot)] },
    !exit && { title: 'Levels above, where the price may rest', items: above },
    { title: 'Tax', items: !exit && ltcgNote(r) ? [{ src: 'Tax', side: 'info', text: ltcgNote(r) }] : [] },
  ])

  // average / add
  const F = facts?.fib, E = facts?.ema
  const zone = F && px && F.r618 < px ? `${rs(F.r618)} to ${rs(F.r382)}` : ''
  set('add', exit ? ['Do not add.'] : add ? [
    `Buy ${a.kind === 'small' ? 'half your normal amount' : 'your normal amount'} near ${rs(a.price)}.`,
    `Put a separate stop at ${rs(a.stop)} for the new shares (${num(a.risk_pct, 1)}% risk). Its own 1:5 is ${rs(a.t5)}.`,
    'Record it with “I bought the add-on” below.',
  ] : ['Do not buy more now.', strong && !['gfs', 'rev'].includes(r.pair) && 'You will get a bell when Part 2 gives a fresh ENTRY on this stock.'], [
    { title: add ? 'Why add' : 'Why not now', items: [
      rule(add ? 'A fresh ENTRY on a Strong stock, above your average price. In the test, this earned about 1.7 times the profit of one buy.' : row('add').text),
      !add && px != null && px < r.price ? rule('Buying more to lower the average turns a small planned loss into a large one.') : null,
      ...(add ? good : bad)].filter(Boolean) },
    !exit && !add && zone && strong && { title: 'Where a fresh signal may come', items: [
      { src: 'Fibonacci', side: 'info', text: `A dip into ${zone} (38.2% to 61.8% of the last rise) is a normal rest area. Wait for the ENTRY there; the level alone is not a reason to buy.` },
      ...(E?.d50 && E.d50 < px ? [{ src: 'EMA', side: 'info', text: `The 50-day EMA is at ${rs(E.d50)}, ${pct(E.d50)} below the price.` }] : [])] },
  ])

  // protect with a put
  const ps = row('protect').state
  const ev = sig.filter((x) => x.src === 'Event')
  set('protect', put ? [`Keep the ${num(put.strike)} PE till ${dayText(put.expiry)}, or follow the guidance in the Options box.`]
    : block ? [`Your only protection is the stop ${rs(r.stop)}. Keep the order live.`, results && 'Results are near. If a sudden fall worries you, holding a smaller quantity is the only other way.']
      : ps === 'ready' ? [P && `To protect, buy ${num(idea.lots)} lot of ${num(P.strike)} PE near ${rs(P.price)}. The most you can lose on it is ${rs(P.price * idea.qty, 0)}.`, exit ? 'Selling the shares is simpler and costs nothing. The put is only if you must keep them.' : 'Buy it before the result day; the price of puts usually rises as the day comes near.', results && 'Sell the put after the results if the fall does not come.']
        : ['Nothing to buy now. The stop order is enough.'], [
    { title: ps === 'ready' ? 'Why protect' : ps === 'on' ? 'Why you have it' : 'Why not now', items: [
      results ? rule(`A stop cannot protect a gap: after bad results the price can open far below ${rs(r.stop)}. A put covers that gap.`)
        : rule(exit ? 'The exit rule has fired, so the shares have a real risk of falling more.' : 'A put costs money every month. Without an event, the stop does most of this job for free.'), ...ev] },
    !block && P && { title: 'Is this put useful?', items: [
      { src: 'Price', side: 'info', text: `The ${num(P.strike)} PE covers falls below ${num(P.strike)} (${pct(P.strike)} under the price). Your stop is ${rs(r.stop)}.` },
      ...(facts?.levels?.support ? [{ src: 'Support', side: 'info', text: `The nearest support is ${rs(facts.levels.support)}. ${P.strike >= facts.levels.support ? 'The put starts working before this support breaks.' : 'The put starts working only after this support breaks.'}` }] : [])] },
  ])

  // covered call
  const is = row('income').state
  const R = facts?.levels?.resistance
  set('income', call ? [row('income').state === 'now' ? 'Buy back the call as the line above says.' : `Keep the sold ${num(call.strike)} CE and watch the Options box.`]
    : block ? ['Nothing to do.'] : is === 'ready' ? [
      C && `If you want the income, sell ${num(idea.lots)} lot of ${num(C.strike)} CE near ${rs(C.price)}.`,
      'Do this only if you are ready to give the shares at that price.',
      'Buy the call back when 80% of the premium is earned, or when momentum is up again.',
    ] : ['Do not sell a call now.'], [
    { title: is === 'ready' ? 'Why now' : is === 'on' || is === 'now' ? 'Why' : 'Why not now', items: [
      rule(call ? 'A sold call earns when the stock rests, and blocks profit when the stock runs.' : block ? row('income').text : is === 'ready' ? 'The stock is resting, so a big rise is less likely in the next weeks.' : exit ? 'A sold call does not stop a fall. Sell the shares first.' : idea.kind === 'collar' ? 'The stock is weak. The call money is small against a possible fall.' : 'The rise is strong. A sold call would stop your profit at its strike.'),
      !block ? rule('In the test, selling calls every month earned 0.4 to 0.5% a month less than only holding.') : null,
      ...sig.filter((x) => x.src === 'Momentum')].filter(Boolean) },
    !block && C && is !== 'no' && { title: 'Is this strike safe?', items: [
      ...(R ? [{ src: 'Resistance', side: 'info', text: `The nearest resistance is ${rs(R)}. ${C.strike >= R ? 'The strike is above it, which is better.' : 'The strike is below it, so the price can reach the strike easily.'}` }] : []),
      ...(results ? [{ src: 'Event', side: 'down', text: `Results ${inDays(resDays)}: the price can jump above the strike.` }] : [])] },
  ])
}

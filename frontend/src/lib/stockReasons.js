/*
  Plain-word reasons for the "What to do now" table (owner, 31 Dec 2026): momentum, EMA, RSI, Fibonacci,
  wave guide, support / resistance, company numbers and events, each as { src, side, text, hot }.
  side: up = supports the stock · down = speaks against it · info = neutral. hot = the price is stretched.
  Pure text from numbers already on the page. Information only: no action depends on it.
*/
const num = (v, d = 1) => Number(v).toLocaleString('en-IN', { maximumFractionDigits: d })
const rs = (v) => `₹${num(v, 2)}`
const day = (t) => new Date(`${t.slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })
const left = (t) => { const a = new Date(); a.setHours(0, 0, 0, 0); return Math.round((new Date(`${t.slice(0, 10)}T00:00:00`) - a) / 86400000) }
const when = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`)
const and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`)
const cagr = (a, b, n) => (a > 0 && b > 0 && n > 0 ? ((b / a) ** (1 / n) - 1) * 100 : null)
const median = (l) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null }

/* one honest line on how many signs are good and how many are weak */
export function balance(list) {
  const u = pick(list, 'up').length, d = pick(list, 'down').length
  if (!u && !d) return []
  const s = `${u} sign${u === 1 ? ' is' : 's are'} good and ${d} ${d === 1 ? 'is' : 'are'} weak.`
  return [{ src: 'Overall', side: 'info', text: d > u ? `${s} The stock looks weak today, so hold only while the stop is safe, and do not buy more.` : u > d ? `${s} The chart and the company support holding.` : `${s} The picture is mixed, so the stop matters most.` }]
}

export const pick = (list, side) => list.filter((x) => x.side === side)

function momentum(c, p) {
  if (c.family) {
    const f = c.family
    if (f.f == null) return []
    return [{ src: 'Momentum', side: f.f >= 60 ? 'up' : 'down', text: `RSI ${f.rsi}: monthly ${f.gf == null ? '—' : num(f.gf)}, weekly ${num(f.f)}, daily ${f.son == null ? '—' : num(f.son)}. The weekly one must stay at 60 or more.` }]
  }
  const w = c.weekly === 'BULLISH' ? { side: 'up', t: 'The weekly trend is up.' } : c.weekly === 'BEARISH' ? { side: 'down', t: 'The weekly trend is down.' } : c.weekly === 'MIXED' ? { side: 'info', t: 'The weekly trend is mixed.' } : null
  const out = []
  const l = c.htf_lines, at = l ? ` (Fast ${num(l.R)}, Signal ${num(l.G)})` : ''
  const m = { confirmed: ['up', `momentum is confirmed: Fast, Signal and Slow are in order and above 50${at}. Buyers are in control.`],
    started: ['up', `momentum has started to turn up${at}, but is not confirmed yet.`], resting: ['info', `momentum is resting but still above 50${at}. Strong stocks rest often.`],
    down: ['down', `momentum is below 50${at}. Sellers are in control.`], mixed: ['info', `momentum has no clear order yet${at}.`] }[c.htf]
  if (m) out.push({ src: 'Momentum', side: m[0], text: `${p.hi} ${m[1]}` })
  if (w) out.push({ src: 'Trend', side: w.side, text: w.t })
  return out
}

function ema(f) {
  const e = f.ema || {}, c = f.close
  const list = [['20', e.d20], ['50', e.d50], ['200', e.d200]].filter((x) => x[1] != null)
  if (!list.length) return []
  const up = list.filter((x) => c >= x[1]), dn = list.filter((x) => c < x[1])
  const show = (l) => and(l.map((x) => `${x[0]}-day (${rs(x[1])})`))
  const long = e.d200 == null ? null : c >= e.d200
  const out = [{ src: 'EMA', side: !dn.length ? 'up' : !up.length || long === false ? 'down' : 'info',
    text: !dn.length ? `The close ${rs(c)} is above the ${show(up)} EMA. The trend is up on all of them.`
      : !up.length ? `The close ${rs(c)} is below the ${show(dn)} EMA. The trend is weak on all of them.`
        : `The close ${rs(c)} is above the ${show(up)} EMA but below the ${show(dn)} EMA.${long ? ' The long trend is still up; the short trend is resting.' : long === false ? ' This is a bounce inside a weak long trend.' : ''}` }]
  if (e.w200 != null) out.push({ src: 'EMA', side: c >= e.w200 ? 'up' : 'down', text: `The 200-week EMA is ${rs(e.w200)}; the price is ${num(Math.abs(c / e.w200 - 1) * 100)}% ${c >= e.w200 ? 'above' : 'below'} it.` })
  if (f.atr && e.d20 && (c - e.d20) / f.atr > 3) out.push({ src: 'EMA', side: 'info', hot: true, text: `The price is ${num((c / e.d20 - 1) * 100)}% above its 20-day EMA, which is stretched. A rest or a dip is normal from here.` })
  return out
}

function rsi(f) {
  const r = f.rsi || {}
  if (r.d == null) return []
  const w = r.w, bits = [`daily ${num(r.d)}`, w != null && `weekly ${num(w)}`, r.m != null && `monthly ${num(r.m)}`].filter(Boolean).join(', ')
  const out = [{ src: 'RSI', side: w == null ? 'info' : w >= 55 ? 'up' : w < 45 ? 'down' : 'info',
    text: `RSI ${r.n}: ${bits}. ${w == null ? 'Not enough weekly history.' : w >= 55 ? 'The weekly strength is good.' : w < 45 ? 'The weekly strength is weak.' : 'The weekly strength is in the middle, neither strong nor weak.'}` }]
  if (r.d >= 75) out.push({ src: 'RSI', side: 'info', hot: true, text: `Daily RSI ${num(r.d)} is very high. The rise is fast, so a rest is likely. It is not a sell signal.` })
  else if (r.d <= 30) out.push({ src: 'RSI', side: 'info', text: `Daily RSI ${num(r.d)} is very low. A bounce is possible, but it is not a buy signal.` })
  return out
}

function fib(f) {
  const x = f.fib
  if (!x) return []
  const back = (x.high - f.close) / (x.high - x.low) * 100
  const s = `Last ${f.tf} rise ${rs(x.low)} to ${rs(x.high)}`
  if (back <= 5) return [{ src: 'Fibonacci', side: 'up', text: `${s}: the price is at the top of it. The next levels are ${rs(x.e1272)} (127.2%) and ${rs(x.e1618)} (161.8%).` }]
  if (back <= 38.2) return [{ src: 'Fibonacci', side: 'up', text: `${s}: only ${num(back, 0)}% is given back. The first support is 38.2% at ${rs(x.r382)}.` }]
  if (back <= 61.8) return [{ src: 'Fibonacci', side: 'info', text: `${s}: ${num(back, 0)}% is given back, a normal rest. It should hold 61.8% at ${rs(x.r618)}.` }]
  return [{ src: 'Fibonacci', side: 'down', text: `${s}: ${num(back, 0)}% is given back, more than the 61.8% level ${rs(x.r618)}. The rise is losing its shape.` }]
}

/* Elliott wave guide: always neutral (tested on 40 stocks: the wave number gave no steady edge). */
function wave(f) {
  const w = f.wave
  if (!w) return []
  const say = (text) => [{ src: 'Elliott wave', side: 'info', text }]
  if (!w.n) return say({ falling: 'No rise to count: the price is still near its lowest point of the period.', short: 'Not enough history to count waves.' }[w.why] || 'No clear count. The moves break the basic wave rules, so ignore waves here.')
  const c = `Confidence: ${w.sure === 'fair' ? 'medium' : 'low'}.`
  const from = `Counting from the low ${rs(w.start_price)} (${day(w.start)})`
  return say({
    1: `${from}, this may be wave 1, the first rise. Too early to say more. The count fails below ${rs(w.invalid)}. ${c}`,
    2: `${from}, this may be wave 2, the first dip. It must stay above ${rs(w.invalid)}. ${c}`,
    3: `${from}, this may be wave 3, often the strongest rise${w.passed === false ? ', but it has not crossed the top of wave 1 yet' : ''}. Guide target ${rs(w.target)}; the count fails below ${rs(w.invalid)}. ${c}`,
    4: `${from}, this may be wave 4, a rest before the last rise. It must stay above ${rs(w.invalid)}. ${c}`,
    5: `${from}, this may be wave 5, the last rise of the set. Guide target ${rs(w.target)}; a bigger dip often follows wave 5. The count fails below ${rs(w.invalid)}. ${c}`,
    6: `${from}, five waves look complete and a correction (A-B-C) may be running. The usual rest area is ${w.zone ? `${rs(w.zone[0])} to ${rs(w.zone[1])}` : 'lower'}. ${c}`,
  }[w.n])
}

function companyFacts({ quality: q, company: i, more, r }) {
  const out = [], y = more?.years || [], n = y.length - 1
  if (r.strong_lost) out.push({ src: 'Company', side: 'down', text: 'It is no longer a Strong company in Part 1. Find out what changed.' })
  else if (q?.grade) out.push({ src: 'Company', side: q.grade === 'investable' ? 'up' : q.grade === 'avoid' ? 'down' : 'info', text: { investable: 'Strong company: it passes all 6 checks of Part 1.', watch: 'Watchlist company: it passes 4 or 5 of the 6 checks of Part 1.', avoid: 'Part 1 says Avoid: it fails 3 or more of the 6 checks.' }[q.grade] })
  if (n >= 2) {
    const gp = cagr(y[0].profit_cr, y[n].profit_cr, n), gs = cagr(y[0].sales_cr, y[n].sales_cr, n)
    if (y[n].profit_cr < 0) out.push({ src: 'Results', side: 'down', text: `The company made a loss of ₹${num(-y[n].profit_cr, 0)} Cr in ${y[n].fy}.` })
    else if (gp != null) out.push({ src: 'Results', side: gp >= 8 ? 'up' : gp < 0 ? 'down' : 'info', text: `Profit ${gp >= 0 ? 'grew' : 'fell'} ${num(Math.abs(gp))}% a year from ${y[0].fy} to ${y[n].fy}${gs != null ? `; sales ${gs >= 0 ? 'grew' : 'fell'} ${num(Math.abs(gs))}% a year` : ''}. Last year's profit was ₹${num(y[n].profit_cr, 0)} Cr.` })
  }
  const h = more?.holding || [], a = h[0], b = h[h.length - 1]
  if (h.length > 1) {
    const ch = [['Promoters', 'promoter'], ['Foreign funds', 'fii'], ['Indian funds', 'dii']].map(([w, k]) => ({ w, d: b[k] - a[k], v: b[k] }))
    const net = ch[1].d + ch[2].d
    const side = ch[0].d <= -1 || net <= -1.5 ? 'down' : net >= 1 || ch[0].d >= 0.5 ? 'up' : 'info'
    out.push({ src: 'Holding', side, text: `${ch.map((x) => `${x.w} hold ${num(x.v)}% (${Math.abs(x.d) < 0.05 ? 'no change' : `${x.d > 0 ? '+' : '−'}${num(Math.abs(x.d))}`})`).join(', ')} since ${day(a.date)}.` })
  }
  if (i?.pe != null) {
    const pe = median((more?.peers || []).filter((x) => !x.me && x.pe > 0).map((x) => x.pe))
    const tag = { discount: ' Part 1 marks the price as a discount.', fair: ' Part 1 marks the price as fair.', expensive: ' Part 1 marks the price as expensive.' }[q?.price_tag] || ''
    out.push({ src: 'Valuation', side: 'info', text: `PE ${num(i.pe)}${pe ? ` against about ${num(pe)} for similar companies` : ''}${i.roe != null ? `; ROE ${num(i.roe)}%` : ''}${i.de != null ? `; debt to equity ${num(i.de, 2)}` : ''}.${tag}` })
  }
  return out
}

function events({ c, company: i, tags }) {
  const out = [], res = c.results || tags?.results
  const n = res ? left(res) : null
  if (n != null && n >= 0) out.push({ src: 'Event', side: n <= 10 ? 'down' : 'info', text: `Results are due ${when(n)} (${day(res)}).${n <= 10 ? ' The price can jump either way, past your stop.' : ''}` })
  ;(i?.board_next || []).filter((b) => b.date !== res && left(b.date) >= 0).slice(0, 1).forEach((b) => out.push({ src: 'Event', side: 'info', text: `Board meeting ${when(left(b.date))} (${day(b.date)}): ${b.purpose}.` }))
  ;(i?.actions_next || []).filter((x) => left(x.ex_date) >= 0).slice(0, 1).forEach((x) => out.push({ src: 'Event', side: 'info', text: `${x.what}: ex-date ${day(x.ex_date)}. The price usually opens lower by about that amount.` }))
  if (tags?.ban) out.push({ src: 'Event', side: 'info', text: 'F&O ban today: no new option positions are allowed in this stock.' })
  return out
}

export function signals({ r, c, p, tags, facts, company, more, quality }) {
  return [...momentum(c, p), ...(facts ? [...ema(facts), ...rsi(facts), ...fib(facts), ...wave(facts)] : []),
    ...companyFacts({ quality, company, more, r }), ...events({ c, company, tags })]
}

/* price levels around the price, nearest first; levels closer than 0.3% to each other become one line */
function merge(list, px) {
  const out = []
  list.forEach((x) => {
    const last = out[out.length - 1]
    if (last && Math.abs(last.v / x.v - 1) < 0.003) last.words.push(x.w)
    else out.push({ v: x.v, src: x.src, words: [x.w] })
  })
  return out.map((x) => ({ src: x.src, side: 'info', text: `${rs(x.v)} (${num(Math.abs(x.v / px - 1) * 100)}% ${x.v < px ? 'below' : 'above'}): ${x.words.join('; ')}` }))
}

export function levelsBelow({ r, px, facts: f }) {
  if (!px) return []
  const e = f?.ema || {}, x = f?.fib || {}
  return merge([{ v: r.stop, src: 'Stop', w: 'your stop — sell all here' }, { v: f?.levels?.support, src: 'Support', w: 'last swing low' },
    { v: e.d50, src: 'EMA', w: '50-day EMA' }, { v: e.d200, src: 'EMA', w: '200-day EMA' }, { v: e.w200, src: 'EMA', w: '200-week EMA' },
    { v: x.r382, src: 'Fibonacci', w: '38.2% of the last rise' }, { v: x.r618, src: 'Fibonacci', w: '61.8% of the last rise' }]
    .filter((l) => l.v != null && l.v < px).sort((a, b) => b.v - a.v), px).slice(0, 7)
}

export function levelsAbove({ r, px, facts: f, target }) {
  if (!px) return []
  const x = f?.fib || {}
  return merge([{ v: r.t3, src: 'Plan', w: '1:3, information only' }, { v: target, src: 'Plan', w: '1:5 — book the full profit here' },
    { v: f?.levels?.resistance, src: 'Resistance', w: 'last swing high' }, { v: f?.levels?.high52, src: 'Resistance', w: '52-week high' },
    { v: x.e1272, src: 'Fibonacci', w: '127.2% extension' }, { v: x.e1618, src: 'Fibonacci', w: '161.8% extension' }, { v: f?.wave?.target, src: 'Elliott wave', w: 'guide target of the wave count' }]
    .filter((l) => l.v != null && l.v > px).sort((a, b) => a.v - b.v), px).slice(0, 7)
}

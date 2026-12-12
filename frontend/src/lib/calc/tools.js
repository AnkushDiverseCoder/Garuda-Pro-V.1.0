/* The Calculator's maths — pure functions, numbers in, numbers out.
   Position size, Risk, Lumpsum, SIP, SWP, Loan EMI, Smart Trading and the
   Zero to Hero Ladder are copied unchanged from the old app's Calculator.jsx
   (origin/main), only lifted out of the components. Option payoff, pivots and
   loss recovery are new in Garuda Pro (owner approved 12 Dec 2026).
   Smart Invest's engine is in ./smart-invest.js. */
import { MON, addMonths, fmtDate } from './format'
import { vehOf, catOf } from './smart-invest'

/* ---------------- Position size ---------------- */
export function positionSize({ capital, risk, entry, stop, lot }) {
  const cap = capital, rk = risk, en = entry, sl = stop, ls = Math.max(1, lot || 1)
  const long = en >= sl
  const riskAmt = cap * rk / 100
  const per = Math.abs(en - sl)
  let qty = per > 0 ? Math.floor(riskAmt / per) : 0
  qty = Math.floor(qty / ls) * ls
  const posVal = qty * en
  const deployed = cap > 0 ? posVal / cap * 100 : 0
  const actualRisk = qty * per
  const targets = [1, 2, 3, 5].map((R) => {
    const tp = long ? en + R * per : en - R * per
    const profit = qty * per * R
    return { R: R + 'R', tp, profit, roc: cap ? profit / cap * 100 : 0 }
  })
  return { riskAmt, per, qty, lots: ls > 1 ? qty / ls : null, posVal, deployed, cap, actualRisk, long, targets }
}

/* ---------------- Risk & win rate ---------------- */
export function riskQuality({ entry, stop, target, winRate, qty, trades }) {
  const en = entry, sl = stop, tg = target, wr = winRate / 100, q = qty, n = Math.max(1, trades || 1)
  const riskU = Math.abs(en - sl), rewU = Math.abs(tg - en)
  const risk = riskU * q, reward = rewU * q
  const rr = risk ? reward / risk : 0
  const be = 1 / (1 + rr) * 100
  const expU = (wr * rewU - (1 - wr) * riskU)
  const exp = expU * q
  const kelly = rr > 0 ? (wr - (1 - wr) / rr) * 100 : 0
  const wins = Math.round(n * wr), losses = n - wins
  const netP = wins * reward - losses * risk
  return { riskU, rewU, risk, reward, rr, be, exp, kelly, wr: wr * 100, wins, losses, netP, n, grossWin: wins * reward, grossLoss: losses * risk }
}

/* ---------------- Lumpsum ---------------- */
export function lumpsum({ amount, rate, years }) {
  const P = amount, i = rate / 100, n = Math.max(1, Math.round(years || 1))
  const chart = [{ label: '0y', invested: P, value: P }]
  const rows = []
  let prev = P
  for (let y = 1; y <= n; y++) {
    const val = P * Math.pow(1 + i, y)
    rows.push({ y, opening: prev, interest: val - prev, closing: val })
    chart.push({ label: y + 'y', invested: P, value: val })
    prev = val
  }
  const fv = P * Math.pow(1 + i, n)
  return { fv, invested: P, gains: fv - P, chart, rows, mult: P ? fv / P : 0, absRet: P ? (fv - P) / P * 100 : 0 }
}

/* ---------------- SIP (monthly / quarterly / yearly + step-up) ---------------- */
export function sip({ amount, freq, rate, years, stepUp }) {
  const base = amount, i = rate / 1200, yrs = Math.max(1, Math.round(years || 1)), n = yrs * 12, su = stepUp / 100
  const per = freq === 'monthly' ? 1 : freq === 'quarterly' ? 3 : 12
  let bal = 0, invested = 0, contrib = base
  const chart = [{ label: '0y', invested: 0, value: 0 }]
  const rows = []
  let yInvested = 0
  for (let mth = 1; mth <= n; mth++) {
    bal *= (1 + i)
    if ((mth - 1) % per === 0) { bal += contrib; invested += contrib; yInvested += contrib }
    if (mth % 12 === 0) {
      const yr = mth / 12
      rows.push({ y: yr, invYear: yInvested, invested, value: bal, gains: bal - invested })
      chart.push({ label: yr + 'y', invested, value: bal })
      contrib = Math.round(contrib * (1 + su)); yInvested = 0
    }
  }
  return { fv: bal, invested, gains: bal - invested, chart, rows, mult: invested ? bal / invested : 0 }
}

/* ---------------- SWP ---------------- */
export function swp({ corpus, withdrawal, rate, years }) {
  const P = corpus, i = rate / 1200, w = withdrawal, n = Math.max(1, Math.round(years || 1)) * 12
  let bal = P, withdrawn = 0, totalInt = 0, depletedMonth = null
  const chart = [{ label: '0y', value: P }]
  const rows = []
  let yStart = P, yWd = 0, yInt = 0
  for (let mth = 1; mth <= n; mth++) {
    const interest = bal * i
    let cut = w
    if (bal + interest < w && depletedMonth === null) { cut = bal + interest; depletedMonth = mth }
    bal = bal + interest - cut
    withdrawn += cut; totalInt += interest; yWd += cut; yInt += interest
    if (mth % 12 === 0 || mth === n || (depletedMonth === mth)) {
      rows.push({ y: Math.ceil(mth / 12), opening: yStart, withdrawn: yWd, interest: yInt, closing: Math.max(0, bal) })
      chart.push({ label: Math.ceil(mth / 12) + 'y', value: Math.max(0, bal) })
      yStart = bal; yWd = 0; yInt = 0
    }
    if (depletedMonth !== null && mth >= depletedMonth) break
  }
  return { final: Math.max(0, bal), withdrawn, totalInt, depletedMonth, chart, rows, lasts: depletedMonth === null }
}

/* ---------------- Loan EMI + prepayments ---------------- */
export const LOAN_RATES = { Vehicle: 9.5, Home: 8.6, Personal: 13, Gold: 10.5 }
export function emi({ principal, rate, tenure, unit, start, extra, oneTimes }) {
  const p = principal, i = rate / 1200
  const n = Math.max(1, Math.round(unit === 'Years' ? (tenure || 1) * 12 : (tenure || 1)))
  const emiAmt = i > 0 ? p * i * Math.pow(1 + i, n) / (Math.pow(1 + i, n) - 1) : p / n
  const startD = start ? new Date(start + 'T00:00:00') : new Date()
  const ots = (oneTimes || []).filter((x) => x[0] > 0)
  const extraM = extra || 0
  // never-closes guard: EMI must exceed first-month interest
  const closes = emiAmt > p * i || extraM > 0 || ots.length > 0
  let bal = p, totalInt = 0, m = 0
  const rows = [], chart = [{ label: '0', value: p }]
  while (bal > 0.5 && m < 1200 && closes) {
    m++
    const opening = bal
    const interest = opening * i
    let emiPrincipal = emiAmt - interest
    if (emiPrincipal < 0) emiPrincipal = 0
    const oneTime = ots.filter((x) => x[1] === m).reduce((s, x) => s + x[0], 0)
    let principalPaid = emiPrincipal + extraM + oneTime
    let emiPaid = emiAmt
    if (principalPaid >= opening) { principalPaid = opening; emiPaid = Math.min(emiAmt, opening + interest - extraM - oneTime); if (emiPaid < 0) emiPaid = opening + interest > 0 ? opening + interest : 0 }
    const closing = opening - principalPaid
    totalInt += interest
    rows.push({ m, date: fmtDate(addMonths(startD, m - 1)), opening, emi: emiPaid, extra: principalPaid < opening ? extraM : Math.min(extraM, opening), oneTime, interest, principal: principalPaid, closing })
    if (m % 12 === 0 || closing <= 0.5) chart.push({ label: String(Math.ceil(m / 12)), value: Math.max(0, closing) })
    bal = closing
  }
  const actualMonths = rows.length
  const totalPaid = p + totalInt
  const intWithout = emiAmt * n - p
  const closesOn = actualMonths ? fmtDate(addMonths(startD, actualMonths - 1)) : '—'
  return { emi: emiAmt, n, actualMonths, totalInt, totalPaid, intWithout, intSaved: intWithout - totalInt, monthsSaved: n - actualMonths, closesOn, rows, chart, principal: p, closes, hasPrepay: extraM > 0 || ots.length > 0 }
}

/* ---------------- Smart Trading ---------------- */
export const TRADE_TYPES = [
  { v: 'intraday', l: 'Intraday', turns: 15, charge: 0.06, slip: 0.10, tax: 30,
    tax_note: 'Speculative business income — added to your income and taxed at your slab rate.' },
  { v: 'swing', l: 'Swing Trading', turns: 1, charge: 0.25, slip: 0.15, tax: 20,
    tax_note: 'Short-term capital gains on listed equity — 20%.' },
  { v: 'investment', l: 'Investment', turns: 0.3, charge: 0.30, slip: 0.10, tax: 12.5,
    tax_note: 'Long-term capital gains — 12.5% on gains above ₹1.25 lakh a year.' },
  { v: 'fno', l: 'F&O', turns: 6, charge: 0.15, slip: 0.30, tax: 30,
    tax_note: 'Non-speculative business income — added to your income and taxed at your slab rate.' },
  { v: 'commodity', l: 'Commodities', turns: 4, charge: 0.06, slip: 0.15, tax: 30,
    tax_note: 'Business income — taxed at your slab rate.' },
  { v: 'currency', l: 'Currency', turns: 4, charge: 0.04, slip: 0.08, tax: 30,
    tax_note: 'Business income — taxed at your slab rate.' },
  { v: 'crypto', l: 'Crypto / VDA', turns: 2, charge: 0.50, slip: 0.50, tax: 30,
    tax_note: 'Flat 30% on gains with NO loss set-off, plus 1% TDS on every sale.' },
  { v: 'other', l: 'Other', turns: 1, charge: 0.20, slip: 0.15, tax: 30,
    tax_note: 'Assumed to be business income at your slab rate.' },
]
export const typeOf = (v) => TRADE_TYPES.find((t) => t.v === v) || TRADE_TYPES[1]
export const bucketLabel = (b) => `${vehOf(b.vehicle).l} — ${catOf(b.vehicle, b.cat).l}`

/* Trading capital is held FLAT on purpose: profit is withdrawn or moved into
   the investment leg, so nothing is left behind to compound. */
export function simulateTrading(p) {
  const tMonths = Math.max(1, Math.round(p.years * 12))
  const iMonths = Math.max(1, Math.round(p.invYears * 12))
  const wRate = (p.buckets || []).reduce((t, b) => t + b.rate * b.pct, 0) / 100
  const i = wRate / 1200
  const cap = Math.max(0, p.capital)

  const gross = cap * p.monthly / 100
  const traded = Math.max(0, p.traded)
  const turnover = traded * 2
  const turns = cap > 0 ? traded / cap : 0
  const charges = traded * p.chargePct / 100
  const slip = traded * p.slipPct / 100
  const beforeTax = gross - charges - slip
  const tax = beforeTax > 0 ? beforeTax * p.taxPct / 100 : 0
  const net = beforeTax - tax
  const wd = net > 0 ? net * p.wdPct / 100 : 0
  const re = net > 0 ? net - wd : 0

  const months = []
  let cumGross = 0, cumCost = 0, cumTax = 0, cumNet = 0, cumWd = 0, cumRe = 0
  for (let m = 1; m <= tMonths; m++) {
    cumGross += gross; cumCost += charges + slip; cumTax += tax
    cumNet += net; cumWd += wd; cumRe += re
    months.push({ m, gross, cost: charges + slip, tax, net, wd, re, cum: cumNet })
  }

  const years = Math.ceil(iMonths / 12)
  const alloc = (p.buckets || []).filter((b) => b.pct > 0)
  const allocPct = alloc.reduce((t, b) => t + b.pct, 0)
  const idlePct = Math.max(0, 100 - allocPct)
  const rows = Array.from({ length: years }, (_, k) => ({ y: k + 1, opening: 0, added: 0, growth: 0, closing: 0 }))

  const buckets = alloc.map((b) => {
    const bi = b.rate / 1200
    const monthly = re * b.pct / 100
    let bp = 0, bc = 0
    for (let y = 1; y <= years; y++) {
      const opening = bp
      let added = 0, growth = 0
      for (let k = 0; k < 12; k++) {
        const m = (y - 1) * 12 + k + 1
        if (m > iMonths) break
        const put = m <= tMonths ? monthly : 0
        bp += put; added += put; bc += put
        const g = bp * bi
        bp += g; growth += g
      }
      const row = rows[y - 1]
      row.opening += opening; row.added += added; row.growth += growth; row.closing += bp
    }
    const gain = bp - bc
    const tx = gain > 0 ? gain * b.tax / 100 : 0
    return { ...b, monthly, contributed: bc, pot: bp, gain, tax: tx, afterTax: bp - tx }
  })

  const idleCash = re * idlePct / 100 * Math.min(tMonths, iMonths)
  if (idlePct > 0) {
    for (let y = 1; y <= years; y++) {
      const upto = Math.min(y * 12, tMonths, iMonths)
      rows[y - 1].closing += re * idlePct / 100 * Math.max(0, upto)
    }
  }

  const contributed = buckets.reduce((t, b) => t + b.contributed, 0) + idleCash
  const pot = buckets.reduce((t, b) => t + b.pot, 0) + idleCash
  const invGain = pot - contributed
  const invTax = buckets.reduce((t, b) => t + b.tax, 0)
  const afterTax = pot - invTax
  const real = afterTax / Math.pow(1 + p.infl / 100, iMonths / 12)
  const blended = allocPct > 0 ? alloc.reduce((t, b) => t + b.rate * b.pct, 0) / allocPct : 0

  const halfNet = (cap * (p.monthly / 2) / 100) - charges - slip
  const halfTax = halfNet > 0 ? halfNet * p.taxPct / 100 : 0
  const halfRe = halfNet > 0 ? (halfNet - halfTax) * (1 - p.wdPct / 100) : 0
  let halfPot = 0
  for (let m = 1; m <= iMonths; m++) {
    halfPot += (m <= tMonths ? halfRe : 0)
    halfPot *= (1 + i)
  }

  return {
    p, cap,
    perMonth: { gross, traded, turnover, turns, charges, slip, cost: charges + slip, beforeTax, tax, net, wd, re },
    yearly: gross * 12, yearlyPct: p.monthly * 12,
    costPctOfGross: gross > 0 ? (charges + slip) / gross * 100 : 0,
    months,
    totals: { gross: cumGross, cost: cumCost, tax: cumTax, net: cumNet, wd: cumWd, re: cumRe },
    grandPL: cumNet, onCapitalPct: cap > 0 ? cumNet / cap * 100 : 0,
    rows, contributed, pot, invGain, invTax, afterTax, real,
    buckets, allocPct, idlePct, idleCash, blended, halfPot,
    totalOut: cumWd + afterTax,
  }
}

export function tradingWarnings(r) {
  const p = r.p, out = []
  const annual = p.monthly * 12
  if (annual >= 60) out.push(['bad',
    `${p.monthly}% a month is ${annual}% a year. Sustained over years that would place you ahead of every professional fund in the country. Plan with a number you have actually achieved, not one you hope for.`])
  else if (annual >= 30) out.push(['warn',
    `${annual}% a year is an exceptional result — achievable in a good run, rare to repeat year after year. Try halving it and see whether the plan still works.`])
  if (p.type === 'fno') out.push(['bad',
    'SEBI studies of individual F&O traders have found that roughly 9 in 10 lose money over a three-year period. This calculator assumes you are consistently profitable — which is the assumption most worth questioning.'])
  if (p.type === 'crypto') out.push(['warn',
    'Crypto gains are taxed at a flat 30% with no set-off for losses, and 1% TDS applies on every sale. A losing month cannot be used to reduce the tax on a winning one.'])
  if (r.costPctOfGross >= 60) out.push(['bad',
    `Charges and slippage are eating ${r.costPctOfGross.toFixed(0)}% of your gross profit. At this trade frequency the costs, not the market, decide your result.`])
  else if (r.costPctOfGross >= 35) out.push(['warn',
    `Charges and slippage take ${r.costPctOfGross.toFixed(0)}% of gross profit. Fewer, larger trades usually keep more of the edge.`])
  if (r.perMonth.net <= 0) out.push(['bad',
    'After costs and tax this plan loses money every month. The edge is not large enough to cover what it costs to trade.'])
  if (p.wdPct >= 100) out.push(['warn',
    'You are withdrawing every rupee of profit, so nothing is left to compound. The investment leg stays empty.'])
  return out
}

/* ---------------- Zero to Hero Ladder (the owner's own method) ---------------- */
export const isLeap = (y) => (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))
export const LADDER_HABITS = [
  { k: 'one cup of tea', per: 15 },
  { k: 'two teas a day', per: 30 },
  { k: 'pani puri twice a week', per: 43 },
  { k: 'a tea and a samosa', per: 50 },
  { k: 'pan masala', per: 60 },
  { k: 'a packet of cigarettes', per: 180 },
  { k: 'a peg or two, three nights a week', per: 214 },
]
export function ladder({ x, year, dir, rate, sb, years, people }) {
  const X = x || 0
  const Y = Math.round(year || new Date().getFullYear() + 1)
  const leap = isLeap(Y)
  const N = leap ? 366 : 365
  const md = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  const amtOn = (d) => X * (dir === 'fwd' ? d : (N + 1 - d))

  const months = []
  let d = 0, run = 0, bal = 0, balSum = 0
  for (let m = 0; m < 12; m++) {
    const startDay = d + 1
    let asks = 0
    for (let k = 0; k < md[m]; k++) {
      d++
      const a = amtOn(d)
      asks += a
      bal += a
      balSum += bal
    }
    run += asks
    months.push({ m: MON[m], days: md[m], asks, run, first: amtOn(startDay), last: amtOn(d) })
  }

  const total = run
  const avgBal = balSum / N
  const interest = avgBal * sb / 100
  const pot = total + interest
  const heaviest = months.reduce((a, b) => (b.asks > a.asks ? b : a), months[0])
  const perDay = total / N
  const near = LADDER_HABITS.reduce((a, b) => (Math.abs(b.per - perDay) < Math.abs(a.per - perDay) ? b : a), LADDER_HABITS[0])

  const n = Math.max(1, Math.round(years || 1))
  const i = rate / 100
  const chart = [{ label: '0y', invested: 0, value: 0 }]
  const rows = []
  let v = 0
  for (let yy = 1; yy <= n; yy++) {
    const opening = v
    const growth = opening * i
    v = opening + growth + pot
    rows.push({ y: yy, opening, growth, added: pot, closing: v })
    chart.push({ label: yy + 'y', invested: total * yy, value: v })
  }
  const invested = total * n

  const unitDec = X ? heaviest.asks / X : 0
  const unitYear = N * (N + 1) / 2
  const household = (people || []).map((p) => {
    const px = Number(p.x) || 0
    return { name: p.name || '—', x: px, total: px * unitYear, dec: px * unitDec }
  })
  const famX = household.reduce((a, h) => a + h.x, 0)
  const famTotal = household.reduce((a, h) => a + h.total, 0)

  return { X, Y, leap, N, months, total, avgBal, interest, pot, heaviest, perDay, near,
    fv: v, invested, gains: v - invested, chart, rows, n, household, famX, famTotal, unitDec }
}

/* ================= NEW in Garuda Pro ================= */

/* Option strategy payoff AT EXPIRY. legs: [{ side BUY|SELL, type CE|PE|FUT,
   strike, premium, lots }]; lot = contract size. */
export function payoff(legs, lot, spot) {
  const L = (legs || []).filter((l) => (l.type === 'FUT' || l.strike > 0) && l.lots > 0)
  if (!L.length) return null
  const qtyOf = (l) => (l.side === 'SELL' ? -1 : 1) * l.lots * lot
  const at = (S) => L.reduce((t, l) => {
    const q = qtyOf(l)
    const intrinsic = l.type === 'CE' ? Math.max(S - l.strike, 0) : l.type === 'PE' ? Math.max(l.strike - S, 0) : S
    return t + q * (intrinsic - (l.premium || 0))
  }, 0)
  const ks = L.map((l) => (l.type === 'FUT' ? l.premium : l.strike)).filter((v) => v > 0)
  const mid = spot > 0 ? spot : ks.reduce((a, b) => a + b, 0) / ks.length
  // chart range: the strikes plus room either side (wider for one leg)
  const kMin = Math.min(mid, ...ks), kMax = Math.max(mid, ...ks)
  const span = Math.max(kMax - kMin, mid * 0.03)
  const lo = Math.max(0, kMin - span * 1.2), hi = kMax + span * 1.2
  const xs = new Set([0, lo, hi, ...ks])
  for (let k = 0; k <= 240; k++) xs.add(lo + (hi - lo) * k / 240)
  const pts = [...xs].sort((a, b) => a - b).map((S) => ({ S, pl: at(S) }))
  // slope beyond the highest strike decides "unlimited"
  const upSlope = L.reduce((t, l) => t + (l.type === 'PE' ? 0 : qtyOf(l)), 0)
  const inRange = pts.filter((p) => p.S >= lo)
  const maxP = upSlope > 0 ? Infinity : Math.max(...pts.map((p) => p.pl))
  const maxL = upSlope < 0 ? -Infinity : Math.min(...pts.map((p) => p.pl))
  const be = []
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k]
    if ((a.pl < 0 && b.pl >= 0) || (a.pl > 0 && b.pl <= 0)) {
      const S = a.S + (b.S - a.S) * (0 - a.pl) / (b.pl - a.pl)
      if (!be.some((x) => Math.abs(x - S) < 0.01)) be.push(S)
    }
  }
  const net = L.reduce((t, l) => t + (l.type === 'FUT' ? 0 : -qtyOf(l) * (l.premium || 0)), 0)
  return { pts: inRange, maxP, maxL, be, net, atSpot: spot > 0 ? at(spot) : null, lo, hi,
    rr: Number.isFinite(maxP) && Number.isFinite(maxL) && maxL < 0 ? maxP / -maxL : null }
}

/* Ready-made strategies around the at-the-money strike. */
export const STRATEGIES = [
  { v: 'long-call', l: 'Buy Call', legs: [['BUY', 'CE', 0]] },
  { v: 'long-put', l: 'Buy Put', legs: [['BUY', 'PE', 0]] },
  { v: 'bull-call', l: 'Bull Call Spread', legs: [['BUY', 'CE', 0], ['SELL', 'CE', 2]] },
  { v: 'bear-put', l: 'Bear Put Spread', legs: [['BUY', 'PE', 0], ['SELL', 'PE', -2]] },
  { v: 'straddle-short', l: 'Short Straddle', legs: [['SELL', 'CE', 0], ['SELL', 'PE', 0]] },
  { v: 'strangle-short', l: 'Short Strangle', legs: [['SELL', 'CE', 3], ['SELL', 'PE', -3]] },
  { v: 'straddle-long', l: 'Long Straddle', legs: [['BUY', 'CE', 0], ['BUY', 'PE', 0]] },
  { v: 'iron-condor', l: 'Iron Condor', legs: [['SELL', 'CE', 3], ['BUY', 'CE', 6], ['SELL', 'PE', -3], ['BUY', 'PE', -6]] },
  { v: 'iron-fly', l: 'Iron Butterfly', legs: [['SELL', 'CE', 0], ['SELL', 'PE', 0], ['BUY', 'CE', 4], ['BUY', 'PE', -4]] },
]

/* Pivot levels from the previous day's high / low / close. */
export function pivots(H, L, C) {
  if (!(H > 0 && L > 0 && C > 0) || H < L) return null
  const R = H - L
  const P = (H + L + C) / 3
  const BC = (H + L) / 2, TC = 2 * P - BC
  return {
    classic: { R3: H + 2 * (P - L), R2: P + R, R1: 2 * P - L, P, S1: 2 * P - H, S2: P - R, S3: L - 2 * (H - P) },
    fibonacci: { R3: P + R, R2: P + 0.618 * R, R1: P + 0.382 * R, P, S1: P - 0.382 * R, S2: P - 0.618 * R, S3: P - R },
    camarilla: { R4: C + R * 1.1 / 2, R3: C + R * 1.1 / 4, R2: C + R * 1.1 / 6, R1: C + R * 1.1 / 12,
      S1: C - R * 1.1 / 12, S2: C - R * 1.1 / 6, S3: C - R * 1.1 / 4, S4: C - R * 1.1 / 2 },
    cpr: { TC: Math.max(TC, BC), P, BC: Math.min(TC, BC), width: Math.abs(TC - BC) / P * 100 },
    retrace: [0, 23.6, 38.2, 50, 61.8, 78.6, 100].map((f) => ({ f, up: H - R * f / 100, down: L + R * f / 100 })),
  }
}

/* What a loss needs to come back, and how long at a steady monthly return. */
export function recovery(lossPct, monthlyPct) {
  const l = Math.min(99, Math.max(0, lossPct)) / 100
  const need = l > 0 ? l / (1 - l) * 100 : 0
  const m = monthlyPct > 0 && l > 0 ? Math.log(1 / (1 - l)) / Math.log(1 + monthlyPct / 100) : null
  return { need, months: m }
}
export const RECOVERY_STEPS = [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 90]

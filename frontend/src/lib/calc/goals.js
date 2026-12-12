/*
  Goal planner maths (My Zerodha → Money planner, owner 12 Dec 2026).
  One money model for every question, so all answers agree with each other:
    * the yearly return is compounded MONTHLY (rate / 12 each month) — the
      same as the Calculator's SIP;
    * the monthly amount goes in at the start of each month;
    * "step-up" raises the monthly amount by that % once every 12 months.
  Pure functions — no React, no API.
*/

const MAX_MONTHS = 100 * 12

/* Month by month. Returns the end value, money put in, and a row per year
   (plus a last row for a part year). */
export function grow({ start = 0, monthly = 0, rate = 12, months = 120, stepUp = 0 }) {
  const i = rate / 1200, n = Math.max(0, Math.round(months))
  let bal = start, put = start, add = monthly
  const rows = [{ m: 0, invested: put, value: bal }]
  for (let m = 1; m <= n; m++) {
    bal = (bal + add) * (1 + i)
    put += add
    if (m % 12 === 0 || m === n) rows.push({ m, invested: put, value: bal })
    if (m % 12 === 0) add *= 1 + stepUp / 100
  }
  return { value: bal, invested: put, gain: bal - put, rows }
}

/* Value after `months` of 1 rupee a month (with step-up) — the end value is a
   straight line in the monthly amount, so the needed amount is a division. */
const perRupee = (rate, months, stepUp) => grow({ monthly: 1, rate, months, stepUp }).value

/* How much a month to reach `goal` in `months`. 0 if what you have already gets there. */
export function monthlyFor({ goal, start = 0, rate, months, stepUp = 0 }) {
  const fromStart = grow({ start, rate, months }).value
  if (fromStart >= goal) return { monthly: 0, fromStart, already: true }
  const k = perRupee(rate, months, stepUp)
  return { monthly: k > 0 ? (goal - fromStart) / k : Infinity, fromStart, already: false }
}

/* One amount today (nothing monthly) that grows to `goal`. */
export function lumpFor({ goal, start = 0, rate, months }) {
  const need = goal / Math.pow(1 + rate / 1200, months)
  return Math.max(0, need - start)
}

/* How long until the value first reaches `goal`. null = not within 100 years. */
export function timeTo({ goal, start = 0, monthly = 0, rate, stepUp = 0 }) {
  const i = rate / 1200
  let bal = start, add = monthly, put = start
  if (bal >= goal) return { months: 0, invested: put }
  for (let m = 1; m <= MAX_MONTHS; m++) {
    bal = (bal + add) * (1 + i)
    put += add
    if (bal >= goal) return { months: m, invested: put }
    if (m % 12 === 0) add *= 1 + stepUp / 100
  }
  return null
}

/* The yearly return needed to reach `goal` in `months`. null = above 60 %. */
export function rateFor({ goal, start = 0, monthly = 0, months, stepUp = 0 }) {
  const at = (r) => grow({ start, monthly, rate: r, months, stepUp }).value
  if (at(0) >= goal) return 0
  if (at(60) < goal) return null
  let lo = 0, hi = 60
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2
    if (at(mid) >= goal) hi = mid; else lo = mid
  }
  return hi
}

/* Living off the money: take `withdraw` a month (raised by `rise` % each
   year), the rest keeps earning `rate`. How long does it last? */
export function lasts({ corpus, withdraw, rate, rise = 0 }) {
  const i = rate / 1200
  let bal = corpus, take = withdraw, out = 0
  const rows = [{ m: 0, value: bal, out: 0 }]
  for (let m = 1; m <= MAX_MONTHS; m++) {
    bal = bal * (1 + i) - take
    out += take
    if (bal <= 0) { rows.push({ m, value: 0, out: out + bal }); return { months: m, forever: false, rows, out: out + bal } }
    if (m % 12 === 0) { rows.push({ m, value: bal, out }); take *= 1 + rise / 100 }
  }
  return { months: null, forever: true, rows, out }
}

/* What something costing `today` will cost after `months` of inflation. */
export const futureCost = ({ today, inflation, months }) => today * Math.pow(1 + inflation / 100, months / 12)

/* What a future amount is worth in today's money. */
export const todayMoney = ({ amount, inflation, months }) => amount / Math.pow(1 + inflation / 100, months / 12)

/* "7y 4m" / "11 months" / "now". */
export function span(months) {
  if (months == null) return 'more than 100 years'
  if (months <= 0) return 'now'
  const y = Math.floor(months / 12), m = months % 12
  if (!y) return `${m} month${m > 1 ? 's' : ''}`
  return m ? `${y}y ${m}m` : `${y} year${y > 1 ? 's' : ''}`
}

/* The calendar month that is `months` from now: "Mar 2032". */
export function monthFromNow(months) {
  const d = new Date()
  d.setMonth(d.getMonth() + months)
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })
}

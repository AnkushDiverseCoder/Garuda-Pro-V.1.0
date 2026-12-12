/* Copied unchanged from Garuda Investment (origin/main frontend/src/lib/smart-invest.js)
   for the Pro Calculator, 12 Dec 2026. Do not change the maths here without the owner. */
/* smart-invest.js — the Smart Invest engine, and nothing else.

   WHY THIS FILE EXISTS
       These functions used to live inside Calculator.jsx. They now have to be
       read by two screens: the full Calculator, and the step-by-step Smart
       Invest page the owner asked for. Copying them would have created the one
       failure that matters here — the wizard and the calculator quietly
       disagreeing about the same plan, with no way for a non-programmer to tell
       which number was the real one.

       So the MATHS lives here once, and the two screens differ only in how they
       ask the questions and how they draw the answer. A change to how growth is
       compounded, how tax relief is shared, or how XIRR is bracketed lands on
       both screens in the same commit, or on neither.

   NOTHING IN HERE KNOWS ABOUT REACT
       Every function is pure: numbers in, numbers out. That is what makes it
       testable from a plain script, and it is why the Goal solver can call
       simulateSmart eighty times inside a bisection without a component ever
       re-rendering.
*/

const FREQ = [
  { v: 'weekly', l: 'Weekly', perYear: 52 },
  { v: 'monthly', l: 'Monthly', perYear: 12 },
  { v: 'quarterly', l: 'Quarterly', perYear: 4 },
  { v: 'halfyearly', l: 'Half-yearly', perYear: 2 },
  { v: 'yearly', l: 'Yearly', perYear: 1 },
]
const WD_FREQ = [
  { v: 'monthly', l: 'Monthly', perYear: 12 },
  { v: 'quarterly', l: 'Quarterly', perYear: 4 },
  { v: 'halfyearly', l: 'Half-yearly', perYear: 2 },
  { v: 'yearly', l: 'Yearly', perYear: 1 },
]
const perYearOf = (list, v) => (list.find((f) => f.v === v) || list[1]).perYear

/* Two ledgers, one plan.

   The money no longer sits in a single pot. Each instrument is its own
   ledger with its own rate and its own tax, every contribution is split
   between them, and every withdrawal is drained PRO-RATA by current balance
   — sell a slice of each, which is what rebalancing actually does.

   With one leg it reduces exactly to the old single-rate engine, and the
   Goal solver still passes a plain `rate`, so nothing above it had to change. */
function simulateSmart(p) {
  const n = Math.max(1, Math.round(p.years)) * 12
  const invPer = perYearOf(FREQ, p.freq)
  const wdPer = perYearOf(WD_FREQ, p.wdFreq)

  /* One leg per instrument. A caller that only knows about `rate` — the Goal
     solver, the sensitivity probe — gets a single leg built from it. */
  const src = (p.legs && p.legs.length) ? p.legs : [{ label: 'Portfolio', rate: p.rate, tax: p.taxPct || 0, equity: true }]
  const one = src.length === 1
  const w = (frac) => (one ? [1] : [frac, 1 - frac])
  const wLump = w(Math.min(1, Math.max(0, (p.splitLump ?? 100) / 100)))
  const wSip = w(Math.min(1, Math.max(0, (p.splitSip ?? 100) / 100)))
  const wTop = w(Math.min(1, Math.max(0, (p.splitTop ?? 100) / 100)))

  const legs = src.map((l, k) => ({
    label: l.label, rate: l.rate, tax: l.tax || 0, equity: l.equity !== false,
    i: l.rate / 1200,
    bal: p.lump * wLump[k], invested: p.lump * wLump[k],
    interest: 0, withdrawn: 0,
    yOpen: p.lump * wLump[k], yIn: 0, yInt: 0, yWd: 0,
  }))

  /* Every withdrawal takes a slice of each ledger in proportion to what is
     actually in it. If A holds 8L and B holds 2L, a 1L withdrawal takes 80k
     and 20k — so the allocation keeps its shape as the plan runs. */
  const drain = (want) => {
    const tot = legs.reduce((t, l) => t + l.bal, 0)
    if (tot <= 0 || want <= 0) return 0
    const cut = Math.min(want, tot)
    legs.forEach((l) => {
      const take = cut * (l.bal / tot)
      l.bal -= take; l.withdrawn += take; l.yWd += take
    })
    return cut
  }

  const sipStart = Math.min(n, Math.max(0, p.sipAfter || 0) * 12) + 1
  const sipStopMonth = p.sipYears > 0 ? Math.min(n, sipStart + p.sipYears * 12 - 1) : n
  const topUpStart = Math.min(n, Math.max(0, p.topUpAfter || 0) * 12) + 1
  const topUpStopMonth = p.topUpYears > 0 ? Math.min(n, topUpStart + p.topUpYears * 12 - 1) : n
  const wdStart = Math.min(n, Math.max(0, p.wdAfter) * 12) + 1
  const wdMonths = p.wdYears > 0 ? p.wdYears * 12 : Math.max(0, n - wdStart + 1)
  const wdEnd = Math.min(n, wdStart + wdMonths - 1)
  /* the SECOND withdrawal — a yearly one that can run alongside the regular */
  const wyStart = Math.min(n, Math.max(0, p.wyAfter || 0) * 12) + 1
  const wyMonths = p.wyYears > 0 ? p.wyYears * 12 : Math.max(0, n - wyStart + 1)
  const wyEnd = Math.min(n, wyStart + wyMonths - 1)

  let invested = p.lump, withdrawn = 0, interest = 0, topUps = 0
  /* This year's contributions, kept APART. The two are very different promises
     - one is a monthly habit, the other is a bonus you may or may not get - and
     a table that merges them cannot show a person which of the two actually
     built their corpus. `invested` below still carries the combined figure, so
     nothing that already read it changes. */
  let ySip = 0, yTop = 0
  let sipNow = p.sip, wdNow = p.wd, wyNow = p.wy || 0
  let depletedMonth = null
  const bal = () => legs.reduce((t, l) => t + l.bal, 0)

  const rows = []
  const chart = [{ label: '0y', value: p.lump, invested: p.lump }]
  /* Every movement of real money, stamped with its month. Money IN is
     negative and money OUT positive, which is the sign convention XIRR needs.
     Growth is never a flow - it is what the flows earn. */
  const flows = p.lump > 0 ? [{ m: 0, amt: -p.lump }] : []

  for (let mth = 1; mth <= n; mth++) {
    // step-ups count anniversaries of each stream's own start, not of month 1
    if (p.stepUp > 0 && mth > sipStart && mth <= sipStopMonth && (mth - sipStart) % 12 === 0) sipNow *= (1 + p.stepUp / 100)
    if (p.wdStepUp > 0 && mth > wdStart && mth <= wdEnd && (mth - wdStart) % 12 === 0) wdNow *= (1 + p.wdStepUp / 100)
    if (p.wyStepUp > 0 && mth > wyStart && mth <= wyEnd && (mth - wyStart) % 12 === 0) wyNow *= (1 + p.wyStepUp / 100)

    // growth first, then money in — the order the single-rate engine used
    legs.forEach((l) => { const g = l.bal * l.i; l.bal += g; l.interest += g; l.yInt += g; interest += g })

    let sipCut = 0
    if (mth >= sipStart && mth <= sipStopMonth) {
      if (invPer >= 12) sipCut = sipNow * (invPer / 12)
      else if ((mth - sipStart + 1) % (12 / invPer) === 0) sipCut = sipNow
    }
    if (sipCut > 0) {
      legs.forEach((l, k) => { const a = sipCut * wSip[k]; l.bal += a; l.invested += a; l.yIn += a })
      flows.push({ m: mth, amt: -sipCut })
      ySip += sipCut
    }

    let topCut = 0
    if (p.topUp > 0 && mth >= topUpStart && mth <= topUpStopMonth && (mth - topUpStart + 1) % 12 === 0) {
      topCut = p.topUp; topUps += p.topUp
    }
    if (topCut > 0) {
      legs.forEach((l, k) => { const a = topCut * wTop[k]; l.bal += a; l.invested += a; l.yIn += a })
      flows.push({ m: mth, amt: -topCut })
      yTop += topCut
    }
    invested += sipCut + topCut

    // the regular withdrawal
    if (mth >= wdStart && mth <= wdEnd && p.wd > 0) {
      const due = wdPer >= 12 ? true : ((mth - wdStart + 1) % (12 / wdPer) === 0)
      if (due) {
        const got = drain(wdNow)
        if (got > 0) flows.push({ m: mth, amt: got })
        withdrawn += got
        if (got < wdNow - 0.005 && depletedMonth === null) depletedMonth = mth
      }
    }
    // and the yearly one, which may run at the same time
    if (mth >= wyStart && mth <= wyEnd && wyNow > 0 && (mth - wyStart + 1) % 12 === 0) {
      const got = drain(wyNow)
      if (got > 0) flows.push({ m: mth, amt: got })
      withdrawn += got
      if (got < wyNow - 0.005 && depletedMonth === null) depletedMonth = mth
    }

    if (mth % 12 === 0 || mth === n) {
      rows.push({
        y: Math.ceil(mth / 12),
        opening: legs.reduce((t, l) => t + l.yOpen, 0),
        invested: legs.reduce((t, l) => t + l.yIn, 0),
        sipIn: ySip, topIn: yTop,
        withdrawn: legs.reduce((t, l) => t + l.yWd, 0),
        interest: legs.reduce((t, l) => t + l.yInt, 0),
        closing: Math.max(0, bal()),
        sip: (mth >= sipStart && mth <= sipStopMonth) ? sipNow : 0,
        legs: legs.map((l) => ({
          label: l.label, opening: l.yOpen, added: l.yIn,
          growth: l.yInt, withdrawn: l.yWd, closing: Math.max(0, l.bal),
        })),
      })
      chart.push({ label: Math.ceil(mth / 12) + 'y', value: Math.max(0, bal()), invested })
      legs.forEach((l) => { l.yOpen = l.bal; l.yIn = 0; l.yInt = 0; l.yWd = 0 })
      ySip = 0; yTop = 0
    }
  }

  /* Tax, per ledger.

     HOW MANY TIMES DO YOU GET THE FREE ALLOWANCE?
         That is not a detail, it is the whole question, and it depends on what
         the person actually DOES:

           sell it all at the end   → one financial year of sales → ONE allowance
           sell a slice every year  → one every year → `years` allowances
             and buy it straight back  (this is "harvesting")

         So the count is an input, `exemptYears`, defaulting to 1 — the cautious
         reading, and the true one unless the yearly work is really done. It is
         never guessed at in two different places again.

     Within a plan, the allowance is shared across the equity legs in proportion
     to their gains. Giving each leg its own would quietly multiply it. */
  const legOut = legs.map((l) => {
    const gain = (l.bal + l.withdrawn) - l.invested
    return { label: l.label, rate: l.rate, taxPct: l.tax, equity: l.equity,
             invested: l.invested, growth: l.interest, withdrawn: l.withdrawn,
             final: Math.max(0, l.bal), gain }
  })
  const eqGain = legOut.filter((l) => l.equity).reduce((t, l) => t + Math.max(0, l.gain), 0)
  const exemptTimes = Math.max(1, Math.round(p.exemptYears || 1))
  const exemptPerYear = Math.max(0, p.exempt || 0)
  const exempt = exemptPerYear * exemptTimes
  legOut.forEach((l) => {
    const g = Math.max(0, l.gain)
    const relief = (l.equity && eqGain > 0) ? Math.min(exempt, eqGain) * (g / eqGain) : 0
    l.taxable = Math.max(0, g - relief)
    l.tax = l.taxable * (l.taxPct || 0) / 100
  })
  /* The whole arithmetic, kept so a screen can SHOW it rather than assert a
     total: growth, minus the free part, gives the taxable part, times the rate.
     A number a person can follow is worth more than a number they must trust. */
  const taxBreakdown = {
    gain: legOut.reduce((t, l) => t + Math.max(0, l.gain), 0),
    equityGain: eqGain,
    exemptPerYear,
    exemptTimes,
    exemptUsed: Math.min(exempt, eqGain),
    taxable: legOut.reduce((t, l) => t + l.taxable, 0),
    tax: legOut.reduce((t, l) => t + l.tax, 0),
  }

  const final = Math.max(0, bal())
  const investedTotal = legOut.reduce((t, l) => t + l.invested, 0)
  const blended = investedTotal > 0
    ? legOut.reduce((t, l) => t + l.rate * l.invested, 0) / investedTotal : (src[0].rate || 0)

  return {
    final, invested, withdrawn, interest, topUps, rows, chart, depletedMonth,
    sipEnd: sipNow, wdEnd: wdNow, wyEndAmt: wyNow,
    netGain: final + withdrawn - invested,
    multiple: invested > 0 ? (final + withdrawn) / invested : 0,
    wdStart, wdEndMonth: wdEnd, wyStart, wyEndMonth: wyEnd,
    sipStart, sipStopMonth, topUpStart, topUpStopMonth,
    monthlyEquivalent: invPer >= 12 ? p.sip * (invPer / 12) : (p.sip * invPer) / 12,
    legs: legOut,
    legTax: legOut.reduce((t, l) => t + l.tax, 0),
    taxBreakdown,
    blended, flows, months: n,
  }
}

/* ONE number for a plan with money going in and out at different times.

   Average return is meaningless here: ten lakh invested for ten years and ten
   thousand invested for one month cannot be averaged. XIRR is the rate that
   makes every flow, discounted to today, add up to zero - the honest "your
   whole plan worked out to X% a year", and the same measure a mutual fund
   statement shows.

   Bisection rather than Newton: it cannot diverge, and a plan that withdraws
   everything can genuinely have no solution, which we would rather report as
   "not meaningful" than as a wild number. */
function xirrMonthly(flows, finalValue, endMonth) {
  const cf = [...flows]
  if (finalValue > 0) cf.push({ m: endMonth, amt: finalValue })
  const hasIn = cf.some((f) => f.amt < 0)
  const hasOut = cf.some((f) => f.amt > 0)
  if (!hasIn || !hasOut) return null            // one-sided: no rate exists

  const npv = (r) => cf.reduce((t, f) => t + f.amt / Math.pow(1 + r, f.m / 12), 0)

  let lo = -0.95, hi = 10                       // -95% to +1000% a year
  let flo = npv(lo), fhi = npv(hi)
  if (flo * fhi > 0) return null                // no sign change to bracket
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2
    const fm = npv(mid)
    if (flo * fm <= 0) { hi = mid; fhi = fm } else { lo = mid; flo = fm }
  }
  const r = (lo + hi) / 2
  return (r > -0.9499 && r < 9.99) ? r * 100 : null
}

/* The questions families actually ask - "when do I cross fifty lakh?", "when
   does what it earned overtake what I put in?" The engine already walks the
   whole plan, so these cost nothing but reading its own chart back. */
function milestonesOf(sim) {
  const pts = sim.chart || []
  const peak = Math.max(...pts.map((c) => c.value || 0), 0)
  const LADDER = [500000, 1000000, 2500000, 5000000, 10000000, 20000000,
                  50000000, 100000000]
  /* Only levels the plan GROWS INTO. A ten-lakh lumpsum "crosses five lakh in
     year 0", which is true and useless - a milestone the money started above
     is not a milestone. */
  const start = pts.length ? (pts[0].value || 0) : 0
  const out = []
  LADDER.filter((m) => m <= peak && m > start).forEach((m) => {
    const hit = pts.find((c) => (c.value || 0) >= m)
    if (hit) out.push({ kind: 'level', amount: m, label: hit.label })
  })
  /* the crossover: gains larger than everything put in, i.e. value > 2x
     invested. It is the moment compounding takes over from contribution. */
  const cross = pts.find((c) => c.invested > 0 && c.value > c.invested * 2)
  return { levels: out.slice(-5), cross: cross ? cross.label : null }
}

/* When the corpus runs out, saying "lower the withdrawal" is not an answer.
   These give the number: the largest withdrawal the plan survives, and the
   extra lumpsum today that would rescue the withdrawal already wanted.

   Both bisect on "does it last?" rather than on a value, because survival is
   the actual question and it is monotonic in each of these inputs. */
function survives(p) {
  const s = simulateSmart(p)
  return s.depletedMonth === null
}

function maxWithdrawal(p) {
  if (!(p.wd > 0)) return null
  if (survives(p)) return p.wd                  // already fine
  let lo = 0, hi = p.wd
  if (!survives({ ...p, wd: 0 })) return null   // the yearly one alone breaks it
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2
    if (survives({ ...p, wd: mid })) lo = mid; else hi = mid
  }
  return lo
}

function lumpNeeded(p) {
  if (survives(p)) return 0
  let lo = p.lump, hi = Math.max(100000, p.lump * 2 + 100000)
  for (let k = 0; k < 40 && !survives({ ...p, lump: hi }); k++) hi *= 2
  if (!survives({ ...p, lump: hi })) return null
  for (let k = 0; k < 60; k++) {
    const mid = (lo + hi) / 2
    if (survives({ ...p, lump: mid })) hi = mid; else lo = mid
  }
  return Math.max(0, hi - p.lump)
}

/* Work backwards. Each of these raises the final value when you raise it, so a
   bisection is exact and cannot get stuck — except "years", which is a whole
   number, so that one is scanned. */
function solveSmart(p, target, what) {
  if (!(target > 0)) return null
  const at = (v) => simulateSmart({ ...p, [what]: v }).final

  if (what === 'years') {
    for (let y = 1; y <= 60; y++) if (at(y) >= target) return y
    return null                                   // not reachable inside 60 years
  }

  if (at(p[what]) >= target) return p[what]       // already there
  let lo = what === 'rate' ? 0 : 0
  let hi = what === 'rate' ? 60 : Math.max(1000, target)
  if (what === 'stepUp') hi = 200
  for (let k = 0; k < 40 && at(hi) < target; k++) {
    if (what === 'rate' || what === 'stepUp') return null   // capped, cannot go higher
    hi *= 2
  }
  if (at(hi) < target) return null
  for (let k = 0; k < 70; k++) {
    const mid = (lo + hi) / 2
    if (at(mid) < target) lo = mid; else hi = mid
  }
  return hi
}


/* ══════════════════════════════════════════════════════════════════════
   WHERE THE MONEY GOES — the instrument table

   Moved here from Calculator.jsx when the step-by-step Smart Invest page
   gained the same two-instrument split. Return AND tax both live on the
   category because they diverge sharply, and a second copy of this table is
   how one screen ends up still charging last year's LTCG rate.
   ══════════════════════════════════════════════════════════════════════ */
const vehOf = (v) => VEHICLES.find((x) => x.v === v) || VEHICLES[0]
const catOf = (v, c) => {
  const veh = vehOf(v)
  return veh.cats.find((x) => x.v === c) || veh.cats[0]
}

/* Where the money goes once it leaves the trading account.

   Return AND tax both live on the category, because they diverge sharply:
   equity pays 12.5% LTCG while debt and bonds are added to your income at
   slab rate. Blending them into one number quietly overstates a debt-heavy
   split, which is exactly the mistake this table exists to prevent. */
const VEHICLES = [
  { v: 'mf', l: 'Mutual Fund', cats: [
    { v: 'large', l: 'Large Cap', rate: 11, tax: 12.5 },
    { v: 'flexi', l: 'Flexi / Multi Cap', rate: 12, tax: 12.5 },
    { v: 'mid', l: 'Mid Cap', rate: 13, tax: 12.5 },
    { v: 'small', l: 'Small Cap', rate: 14, tax: 12.5 },
    { v: 'index', l: 'Index Fund', rate: 11, tax: 12.5 },
    { v: 'hybrid', l: 'Hybrid / Balanced', rate: 9.5, tax: 12.5 },
  ] },
  { v: 'stocks', l: 'Stocks', cats: [
    { v: 'large', l: 'Large Cap', rate: 12, tax: 12.5 },
    { v: 'mid', l: 'Mid Cap', rate: 14, tax: 12.5 },
    { v: 'small', l: 'Small Cap', rate: 15, tax: 12.5 },
    { v: 'dividend', l: 'Dividend / Blue chip', rate: 11, tax: 12.5 },
  ] },
  { v: 'etf', l: 'ETF', cats: [
    { v: 'nifty', l: 'Nifty 50 ETF', rate: 11, tax: 12.5 },
    { v: 'next50', l: 'Nifty Next 50 ETF', rate: 12, tax: 12.5 },
    { v: 'gold', l: 'Gold ETF', rate: 9, tax: 12.5 },
    { v: 'liquid', l: 'Liquid ETF / LIQUIDBEES', rate: 6, tax: 30 },
  ] },
  { v: 'debt', l: 'Debt Fund', cats: [
    { v: 'liquid', l: 'Liquid', rate: 6.5, tax: 30 },
    { v: 'short', l: 'Short duration', rate: 7, tax: 30 },
    { v: 'corp', l: 'Corporate bond', rate: 7.5, tax: 30 },
    { v: 'gilt', l: 'Gilt', rate: 7, tax: 30 },
  ] },
  { v: 'bond', l: 'Bonds / T-Bills', cats: [
    { v: 'tbill', l: 'T-Bill (91–364 day)', rate: 6.8, tax: 30 },
    { v: 'gsec', l: 'Government bond (10 yr)', rate: 7, tax: 30 },
    { v: 'aaa', l: 'Corporate bond (AAA)', rate: 8, tax: 30 },
    // held to maturity, SGB redemption is exempt — the one real exception
    { v: 'sgb', l: 'Sovereign Gold Bond', rate: 7.5, tax: 0 },
  ] },
]

/* One Smart Invest leg from the pickers. "Other" is user-named and
   user-rated; everything else takes its category's defaults unless the
   person has overridden them. */
/* "Mutual Fund — Flexi Cap" is too wide for a table head; keep the part
   that identifies it. */
const short2 = (s) => {
  const t = String(s || '')
  return (t.includes('—') ? t.split('—')[1] : t).trim().slice(0, 14)
}

/* Live hint under a split box: what that mix actually blends to. */
function splitHint(pct, ra, rb) {
  const w = Math.min(100, Math.max(0, Number(pct) || 0))
  const blend = (Number(ra) || 0) * w / 100 + (Number(rb) || 0) * (100 - w) / 100
  return `${w}% / ${100 - w}%  →  ${blend.toFixed(2)}% blended`
}

function legOf(veh, cat, rate, tax, name) {
  const label = veh === 'other'
    ? (String(name || '').trim() || 'Other')
    : `${vehOf(veh).l} — ${catOf(veh, cat).l}`
  const eqFamilies = ['mf', 'stocks', 'etf']
  return {
    label,
    rate: Number(rate) || 0,
    tax: Number(tax) || 0,
    // debt, bonds and liquid ETFs are taxed at slab and get no equity relief
    equity: veh === 'other' ? true : (eqFamilies.includes(veh) && cat !== 'liquid'),
  }
}


/* ══════════════════════════════════════════════════════════════════════
   REACHING A GOAL — every route, priced

   Moved here from Calculator.jsx when the step-by-step page gained Goal mode.
   Which routes exist, and what each costs, is maths; only the drawing of them
   differs between the two screens.

   The formatter comes along rather than being written twice, so a row reads
   "₹5 L today + monthly SIP" identically wherever it is shown.
   ══════════════════════════════════════════════════════════════════════ */
const inrS = (n) => {
  n = n || 0
  return n >= 1e7 ? '\u20b9' + (n / 1e7).toFixed(2) + ' Cr'
    : n >= 1e5 ? '\u20b9' + (n / 1e5).toFixed(2) + ' L'
      : '\u20b9' + Math.round(n).toLocaleString('en-IN')
}

/* "I need 50 lakh in 10 years — what do I have to do?"

   There is no single answer, and pretending there is would be the whole
   mistake. A goal can be reached by a big SIP, or a smaller SIP that you raise
   every year, or a lumpsum today plus a modest SIP — and those are very
   different lives. So the boxes say what the person is ABLE to do, and every
   workable combination is priced out side by side. He picks the one that fits.

   Each row is solved with the same tested engine the Plan tab uses, so a row
   here and the year-by-year table below can never disagree. */
function buildGoalScenarios(base, target, o) {
  const rows = []
  const add = (key, label, extra, solveFor, note) => {
    const p = { ...base, lump: 0, sip: 0, stepUp: 0, ...extra }
    const v = solveSmart(p, target, solveFor)
    rows.push({
      key, label, note, solveFor, value: v, ok: v !== null,
      p: v === null ? p : { ...p, [solveFor]: v },
    })
  }
  const L = Math.max(0, o.lumpHave)
  const S = Math.max(0, o.stepUpPct)

  if (o.canSip) add('sip', 'Monthly SIP only', {}, 'sip',
    'the same amount every month, start to finish')
  if (o.canSip && o.canStepUp) add('sipStep', `SIP raised ${S}% every year`, { stepUp: S }, 'sip',
    'starts smaller because it grows with your income')
  if (o.canLump && o.canSip && L > 0) add('lumpSip', `${inrS(L)} today + monthly SIP`, { lump: L }, 'sip',
    'your cash in hand does part of the work')
  if (o.canLump && o.canSip && o.canStepUp && L > 0)
    add('lumpSipStep', `${inrS(L)} today + SIP raised ${S}%/yr`, { lump: L, stepUp: S }, 'sip',
      'the lightest monthly commitment of all')
  if (o.canLump) add('lumpOnly', 'One lumpsum today, nothing after', {}, 'lump',
    'what it costs to finish it in a single stroke')
  return rows
}

export {
  FREQ, WD_FREQ, perYearOf,
  simulateSmart, xirrMonthly, milestonesOf,
  survives, maxWithdrawal, lumpNeeded, solveSmart,
  VEHICLES, vehOf, catOf, legOf, splitHint, short2,
  buildGoalScenarios,
}

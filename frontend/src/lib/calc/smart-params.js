/* Smart Invest: turns what the person TYPED (strings, one object) into the
   engine's parameters, and runs the full answer. Lifted unchanged from the
   old app's SmartInvest component so the main screen, pins and saved plans
   all go through ONE function. */
import { buildGoalScenarios, lumpNeeded, legOf, maxWithdrawal, milestonesOf, simulateSmart, xirrMonthly } from './smart-invest'
import { num } from './format'

export const SMART_START = {
  mode: 'plan', lump: '100000', sip: '1000', freq: 'monthly', rate: '12', years: '10', stepUp: '0',
  sipAfter: '0', sipYears: '', topUp: '0', topUpAfter: '0', topUpYears: '',
  wd: '0', wdFreq: 'monthly', wdAfter: '0', wdYears: '', wdStepUp: '0',
  wy: '0', wyAfter: '0', wyYears: '', wyStepUp: '0',
  split: false, vA: 'debt', cA: 'short', vB: 'mf', cB: 'flexi', rA: '7', tA: '30', rB: '12', tB: '12.5', nameA: '', nameB: '',
  splitLump: '40', splitSip: '20', splitTop: '50', infl: '6', worse: '8', ltcg: '12.5', exempt: '125000', harvest: false,
  target: '5000000', canSip: true, canStepUp: true, canLump: false, goalStepUp: '10', goalLump: '500000', targetIsToday: false,
  wdWithInfl: false, picked: 0,
}

/* NEW in Pro: ready-made starting points. Each only changes a few boxes. */
export const SMART_TEMPLATES = [
  { v: 'retire', l: 'Retirement', note: 'build for 20 years, then live on it', set: { mode: 'plan', lump: '500000', sip: '25000', stepUp: '10', years: '30', wd: '100000', wdAfter: '20', wdWithInfl: true } },
  { v: 'child', l: 'Child education', note: '₹25 L of today\'s money in 15 years', set: { mode: 'goal', target: '2500000', targetIsToday: true, years: '15', canSip: true, canStepUp: true, goalStepUp: '10', canLump: false } },
  { v: 'house', l: 'House down payment', note: '₹20 L in 7 years', set: { mode: 'goal', target: '2000000', targetIsToday: false, years: '7', canSip: true, canStepUp: true, goalStepUp: '8', canLump: true, goalLump: '200000' } },
  { v: 'wealth', l: 'Long-term wealth', note: 'SIP with 10% step-up, 20 years', set: { mode: 'plan', lump: '0', sip: '10000', stepUp: '10', years: '20', wd: '0', wy: '0' } },
  { v: 'income', l: 'Monthly income now', note: 'a corpus paying a pension from today', set: { mode: 'plan', lump: '5000000', sip: '0', years: '25', wd: '30000', wdAfter: '0', wdWithInfl: true, split: true } },
]

export function toParams(v) {
  return {
    lump: Math.max(0, num(v.lump)), sip: Math.max(0, num(v.sip)), freq: v.freq,
    rate: num(v.rate), years: Math.max(1, Math.round(num(v.years, 1))),
    stepUp: Math.max(0, num(v.stepUp)),
    sipAfter: Math.max(0, Math.round(num(v.sipAfter))), sipYears: Math.max(0, Math.round(num(v.sipYears))),
    topUp: Math.max(0, num(v.topUp)), topUpAfter: Math.max(0, Math.round(num(v.topUpAfter))), topUpYears: Math.max(0, Math.round(num(v.topUpYears))),
    wd: Math.max(0, num(v.wd)), wdFreq: v.wdFreq,
    wdAfter: Math.max(0, Math.round(num(v.wdAfter))), wdYears: Math.max(0, Math.round(num(v.wdYears))),
    // "keep my lifestyle the same": the withdrawal rises with prices
    wdStepUp: v.wdWithInfl ? Math.max(0, num(v.infl)) : Math.max(0, num(v.wdStepUp)),
    wy: Math.max(0, num(v.wy)), wyAfter: Math.max(0, Math.round(num(v.wyAfter))), wyYears: Math.max(0, Math.round(num(v.wyYears))),
    wyStepUp: Math.max(0, num(v.wyStepUp)),
    exempt: Math.max(0, num(v.exempt)),
    exemptYears: v.harvest ? Math.max(1, Math.round(num(v.years, 1))) : 1,
    legs: v.split
      ? [legOf(v.vA, v.cA, v.rA, v.tA, v.nameA), legOf(v.vB, v.cB, v.rB, v.tB, v.nameB)]
      : [{ label: 'Portfolio', rate: num(v.rate), tax: num(v.ltcg), equity: true }],
    splitLump: v.split ? Math.min(100, Math.max(0, num(v.splitLump))) : 100,
    splitSip: v.split ? Math.min(100, Math.max(0, num(v.splitSip))) : 100,
    splitTop: v.split ? Math.min(100, Math.max(0, num(v.splitTop))) : 100,
  }
}

/* The whole answer for one set of inputs (same steps as the old screen). */
export function runSmart(v) {
  const p = toParams(v)
  let scenarios = [], usedP = p, goalTarget = 0
  if (v.mode === 'goal') {
    const inflation0 = Math.max(0, num(v.infl))
    // a goal stated in TODAY'S money must be grown for inflation first
    goalTarget = v.targetIsToday ? num(v.target) * Math.pow(1 + inflation0 / 100, p.years) : num(v.target)
    scenarios = buildGoalScenarios(p, goalTarget, {
      canSip: v.canSip, canStepUp: v.canStepUp, canLump: v.canLump,
      lumpHave: Math.max(0, num(v.goalLump)), stepUpPct: Math.max(0, num(v.goalStepUp)),
    })
    const pick = scenarios[Math.min(v.picked || 0, Math.max(0, scenarios.length - 1))]
    if (pick && pick.ok) usedP = pick.p
  }
  const s = simulateSmart(usedP)
  // the bad case scales every leg by the SAME proportion, keeping the mix
  const blendNow = usedP.legs?.length ? usedP.legs.reduce((t, l) => t + l.rate, 0) / usedP.legs.length : usedP.rate
  const factor = blendNow > 0 ? Math.min(1, num(v.worse) / blendNow) : 1
  const bad = simulateSmart({ ...usedP, rate: Math.min(num(v.worse), usedP.rate), legs: (usedP.legs || []).map((l) => ({ ...l, rate: l.rate * factor })) })
  const yrs = usedP.years
  const inflation = Math.max(0, num(v.infl))
  const real = s.final / Math.pow(1 + inflation / 100, yrs)
  const xirr = xirrMonthly(s.flows || [], s.final, s.months || yrs * 12)
  const miles = milestonesOf(s)
  const fix = s.depletedMonth !== null ? { maxWd: maxWithdrawal(usedP), needLump: lumpNeeded(usedP) } : null
  return { ...s, p: usedP, bad, real, inflation, tax: s.legTax || 0, gain: Math.max(0, s.netGain), scenarios,
    goalTarget, targetIsToday: v.targetIsToday, xirr, miles, fix, worseRate: Math.min(num(v.worse), usedP.rate), target: num(v.target) }
}

/*
  sectorAdvice.js — the Sectors page's "what to do" rules, word for word from
  the old Garuda Sector Rotation page. Pure logic: give it one sector row from
  /api/markets/sector-rotation and its place in the ladder (1 = best).
  Returns { action, headline, why, steps, mind }.
*/

/* action → how it is shown (labels exactly as the old app; tones follow
   Garuda Pro's palette — green/red stay for market up/down only) */
export const ACTIONS = {
  go: { label: 'GO AHEAD', tone: 'yellow' },
  wait: { label: 'WAIT', tone: 'butter' },
  watch: { label: 'WATCH', tone: 'ink' },
  avoid: { label: 'AVOID', tone: 'coral' },
  skip: { label: 'LEAVE IT', tone: 'neutral' },
}

export const niceDay = (iso) => {
  if (!iso) return ''
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

export function judge(s, pos) {
  const run = s.run || {}
  const stage = run.active ? run.stage : null
  const b = s.breadth?.pct
  const isTop3 = pos <= 3
  const narrow = b != null && b < 50

  let action, headline
  if (s.flow === 'out') {
    action = 'avoid'
    headline = 'Money is leaving this sector. Stay away for now.'
  } else if (isTop3 && run.active && (stage === 'Early' || stage === 'Mid')) {
    action = 'go'
    headline = stage === 'Early'
      ? 'A strong leader with a young wave. You can go ahead — carefully, with a stop-loss.'
      : 'A healthy leader in the middle of its wave. You can still go — with a stop-loss.'
  } else if (isTop3 && run.active && stage === 'Mature') {
    action = 'go'
    headline = 'A leader, but the wave is past its middle. Only small trades, and keep a tight stop-loss.'
  } else if (isTop3 && run.active && stage === 'Extended') {
    action = 'wait'
    headline = 'This is the leader, but its wave is OLD and tired. Do not chase now — wait for it to rest.'
  } else if (isTop3 && !run.active) {
    action = 'watch'
    headline = 'A leader taking rest. No trade now — watch for its next wave to start.'
  } else if (run.active && stage === 'Early') {
    action = 'watch'
    headline = 'A new wave may be starting here. Too early to trust — watch it for 2–3 days first.'
  } else if ((s.m1 ?? 0) > 2 || (s.m3 ?? 0) > 5) {
    action = 'watch'
    headline = 'It was strong before and is resting now. Keep it on your watchlist for the next wave.'
  } else {
    action = 'skip'
    headline = 'Nothing special is happening here right now. Leave it and focus on the leaders.'
  }

  // "Why" — every fact in plain words
  const why = []
  why.push(`Rank: this week it is #${s.rank_w1 ?? '—'} out of 10 sectors, and this month #${s.rank_m1 ?? '—'}. ` +
    (isTop3 ? 'It is one of the leaders right now.' : 'It is not in the leader group right now.'))
  if (run.active) {
    why.push(`Wave: its winning wave started on ${niceDay(run.started)} — ${run.sessions} trading days ago. ` +
      `Its past waves usually lived about ${run.median_sessions ?? '—'} days. So this wave is ` +
      `${stage === 'Early' ? 'still YOUNG — there may be room left.'
        : stage === 'Mid' ? 'in its MIDDLE — some room may be left.'
          : stage === 'Mature' ? 'past its middle — the easy part may be over.'
            : 'OLD (longer than usual) — it can pause any day.'}`)
    if (run.gain_pct != null) why.push(`Since that wave began, this sector has already moved ${run.gain_pct >= 0 ? 'up' : 'down'} ${Math.abs(run.gain_pct)}%.`)
  } else {
    why.push('Wave: it has NO winning wave right now — its strength line vs NIFTY is below its 20-day average (it is resting or weak).')
  }
  if (b != null) {
    why.push(`Team: today ${s.breadth.up} of ${s.breadth.total} stocks in this sector are green (${b}%). ` +
      (b >= 60 ? 'Most of the team is playing — a healthy move.'
        : b >= 40 ? 'Only half the team is playing — a mixed day.'
          : 'Very few stocks are up — maybe only one big stock is pulling the index.'))
  }
  why.push(`Money: ${s.flow === 'in' ? 'money is coming IN this week (it is beating NIFTY).'
    : s.flow === 'out' ? 'money is going OUT this week (it is losing to NIFTY and falling).'
      : 'money is quiet this week — no clear direction.'}`)
  if ((s.d1 ?? 0) < -1.5) why.push(`Careful: today itself it is down ${Math.abs(s.d1)}% — a weak day.`)

  // "What to do" — steps
  let steps
  if (action === 'go') {
    steps = [
      narrow
        ? 'First open the Heat Map and check WHICH stocks are strong — today only a few are green, so trust only those names.'
        : 'Open the Heat Map and pick only the 2–3 STRONGEST stocks of this sector (never the weakest one because it looks cheap).',
      'Enter with your normal setup (breakout or pullback) and ALWAYS keep a stop-loss.',
      stage === 'Mature' ? 'Keep the trade size SMALL — this wave is already past its middle.' : 'If the wave later becomes EXTENDED, stop taking new trades in it.',
    ]
  } else if (action === 'wait') {
    steps = [
      'Do not take a NEW trade now — the wave is older than this sector\'s usual wave.',
      'Let it rest. A pause or small fall is normal and healthy.',
      'When you see a NEW young wave here ("since <new date> · EARLY"), that is your fresh chance.',
    ]
  } else if (action === 'watch') {
    steps = [
      'No trade yet. Just watch this sector for the next 2–3 days.',
      'If it enters the weekly top 3, or a Rotation Alert appears for it, treat it as the new leader.',
      'Then trade only its strongest stocks, with a stop-loss.',
    ]
  } else if (action === 'avoid') {
    steps = [
      'Do not buy anything in this sector now — money is walking out.',
      'Do not try to catch it because it "looks cheap". A falling sector can keep falling.',
      'Look at it again only when its strength line vs NIFTY rises for a full week.',
    ]
  } else {
    steps = [
      'Nothing to do here today.',
      'Spend your attention on the top-3 sectors instead — that is where the money is.',
    ]
  }

  // when to change your mind
  const mind = action === 'go'
    ? ['It falls out of the weekly top 3.', 'Its strength line vs NIFTY starts falling for 4–5 days.', 'Breadth stays below 40% for a few days (the team stopped playing).']
    : action === 'wait' || action === 'watch'
      ? ['A new EARLY wave appears here → it becomes interesting again.', 'Money flow turns to OUT → forget it for now.']
      : ['Its strength line vs NIFTY turns up and stays up for a week.', 'It enters the weekly top 3 again.']

  return { action, headline, why, steps, mind }
}

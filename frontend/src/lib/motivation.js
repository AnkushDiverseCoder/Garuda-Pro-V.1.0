/*
  motivation.js — the daily line shown on the dashboard (and the login page).

  Theme: the "CAN'T -> CAN" picture. Every line is about breaking self-doubt,
  but written for a trader — discipline, patience, risk and staying in the game.
  Nothing here promises profit; the honesty rule applies to motivation too.

  The line changes every morning and is chosen from the DATE, so the whole team
  sees the same line on the same day — no randomness, no server call.
*/

export const QUOTES = [
  'If you believe in yourself, you can do anything.',
  "The only thing between CAN'T and CAN is one letter — and one decision.",
  'Kick out the T. What remains is CAN — and that is enough to begin.',
  'Doubt has cost traders more money than any bad trade ever did.',
  'You cannot control the market. You can control yourself. Start there.',
  'The market rewards patience, not hurry. Protect the capital first.',
  'A small loss taken today is tuition. A big loss is a fee.',
  'Every expert was once a beginner who refused to say "I can\'t".',
  'No trade is also a position. Waiting is a skill, not weakness.',
  'Your stop-loss is not a defeat. It is your promise to trade tomorrow.',
  'Confidence is not believing you cannot lose. It is knowing you can survive losing.',
  'Discipline is choosing what you want most over what you want right now.',
  'The chart does not know your fear. Only your account does.',
  'Plan the trade while the market is closed. Follow it while the market is open.',
  'One good habit beats ten good tips.',
  'You do not need to be right often — right big and wrong small is enough.',
  'A drawdown is part of the job, not proof that you cannot do this.',
  'The trader who says "I can\'t" has already closed the position.',
  'Consistency beats intensity. Show up, follow the plan, repeat.',
  'Risk only what you can afford to lose, so you can stay long enough to win.',
  'Your best trade this month may be the one you did not take.',
  'Learn from the loss, then set it down. Carrying it makes the next trade heavier.',
  'The market will be here tomorrow. Make sure you are here too.',
  'Belief without a plan is hope. Belief with a plan is an edge.',
  'You will never become fearless. You can become prepared.',
  'Do not chase the move you missed. Wait for the setup you know.',
  'Every "can\'t" you break becomes someone else\'s "how did you do it?"',
  'Small position, clear head. Big position, cloudy head.',
  'Write down why you entered. Your future self will thank you for it.',
  'The goal is not to never lose. The goal is to never blow up.',
  'Green days build the account. Red days build the trader.',
  'Trade the plan you made, not the emotion you feel.',
  'If you can wait for the right setup, you can do anything.',
  'Skill grows quietly. Keep showing up while nobody is clapping.',
  'The strongest kick is the one practised when no one was watching.',
  'Cut the loss. Keep the lesson.',
  'Do not mistake a bull market for genius, or a red month for failure.',
  'You are one habit away from a completely different result.',
  'Respect the risk, and the market will respect your account.',
  'You said "I can\'t" before you learned. Now you know better.',
  'Rules you follow only on good days are not rules.',
  'Protect your peace of mind — it is the capital you cannot recharge.',
]

/** Day number in IST (so the line flips at midnight India time, same for everyone). */
function istDayIndex(d = new Date()) {
  const ist = new Date(d.getTime() + (330 + d.getTimezoneOffset()) * 60000)
  return Math.floor(Date.UTC(ist.getFullYear(), ist.getMonth(), ist.getDate()) / 86400000)
}

/** How many accent colours the strip cycles through (see .motiv-strip in index.css). */
export const ACCENTS = 7

/** Today's line — same for every user, changes each morning.
 *  `accent` (0–6) gives the day its own colour, so the card looks new each morning
 *  while a given quote always keeps the same colour. */
export function quoteOfTheDay(d = new Date()) {
  const i = ((istDayIndex(d) % QUOTES.length) + QUOTES.length) % QUOTES.length
  return { text: QUOTES[i], index: i + 1, total: QUOTES.length, accent: i % ACCENTS }
}

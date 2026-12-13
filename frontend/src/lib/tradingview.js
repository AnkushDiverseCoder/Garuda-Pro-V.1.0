/* tradingview.js — the naming rules, and turning a list on screen into a watchlist.

   WHY THIS IS A LIB AND NOT PART OF THE COMPONENT
       It is pure arithmetic on strings, it is now used by two components and a
       dozen pages, and — the reason that decided it — a mapping nobody can test
       is a mapping nobody can trust. Everything here runs under node with no
       browser and no React, so it has a test suite.

   THE MAP IS VERIFIED, NOT GUESSED
       TradingView does not name Indian indices the way NSE does. NIFTY IT is
       CNXIT there, PSU BANK is CNXPSUBANK, FINNIFTY is CNXFINANCE. Every entry
       was opened and confirmed to load a live chart before it was written down.
       Plain tickers — stocks and ETFs — need no mapping: NSE uses the symbol
       TradingView answers to.

   WHEN IT CANNOT BE SURE, IT SAYS NOTHING
       An unmapped multi-word name yields null. A missing symbol is an annoyance
       you can report; a guessed one lands the reader on "symbol not found" and
       teaches them not to trust the next one.
*/

/* Index names as this app writes them → the symbol TradingView answers to. */
export const TV_INDEX = {
  'NIFTY': 'NSE:NIFTY',
  'NIFTY 50': 'NSE:NIFTY',
  'NIFTY50': 'NSE:NIFTY',
  'NIFTY BANK': 'NSE:BANKNIFTY',
  'BANKNIFTY': 'NSE:BANKNIFTY',
  'BANK NIFTY': 'NSE:BANKNIFTY',
  'NIFTY FIN SERVICE': 'NSE:CNXFINANCE',
  'FINNIFTY': 'NSE:CNXFINANCE',
  'NIFTY IT': 'NSE:CNXIT',
  'NIFTY PHARMA': 'NSE:CNXPHARMA',
  'NIFTY AUTO': 'NSE:CNXAUTO',
  'NIFTY FMCG': 'NSE:CNXFMCG',
  'NIFTY METAL': 'NSE:CNXMETAL',
  'NIFTY REALTY': 'NSE:CNXREALTY',
  'NIFTY PSU BANK': 'NSE:CNXPSUBANK',
  'NIFTY CPSE': 'NSE:CPSE',
  'NIFTY MID SELECT': 'NSE:NIFTY_MID_SELECT',
  'MIDCPNIFTY': 'NSE:NIFTY_MID_SELECT',
  'SENSEX': 'BSE:SENSEX',
  'BSE SENSEX': 'BSE:SENSEX',
  'INDIA VIX': 'NSE:INDIAVIX',
}

/* What TradingView should be asked for, or null if we cannot say honestly. */
export function tvSymbol(name) {
  const raw = String(name || '').trim().toUpperCase()
  if (!raw) return null

  /* an exchange was already supplied — trust it */
  if (raw.includes(':')) return raw

  const clean = raw.replace(/[^A-Z0-9 &_-]/g, '').replace(/\s+/g, ' ').trim()
  if (TV_INDEX[clean]) return TV_INDEX[clean]

  /* A plain ticker — a stock or an ETF. NSE and TradingView agree on these, so
     no mapping is needed and none is invented. */
  if (/^[A-Z0-9&_-]+$/.test(clean) && clean.length <= 20) return `NSE:${clean}`

  /* A multi-word name that is not in the map. Rather than send somebody to a
     chart that does not exist, say nothing. */
  return null
}

/* Timeframes, for the scans that mean a particular one. */
export const TV_INTERVAL = { '1hour': '60', hourly: '60', '75': '75', daily: 'D', weekly: 'W', monthly: 'M' }

export function tvUrl(name, tf) {
  const sym = tvSymbol(name)
  if (!sym) return null
  const iv = tf ? `&interval=${TV_INTERVAL[tf] || 'D'}` : ''
  return `https://in.tradingview.com/chart/?symbol=${encodeURIComponent(sym)}${iv}`
}

/* ------------------------------------------------------------------ watchlists

   TradingView imports a flat, comma-separated list of `EXCHANGE:SYMBOL`, and
   treats an entry beginning with ### as a section heading. That is the whole
   format. Both the clipboard and the .txt carry the identical string, so the
   two routes into TradingView can never drift apart.
*/

/* One list. De-duplicated on the SYMBOL (a screen can print the same stock
   twice), order kept, and anything unmappable counted rather than guessed. */
export function tvList(names) {
  const seen = new Set()
  const symbols = []
  let dropped = 0
  for (const n of names || []) {
    const s = tvSymbol(n)
    if (!s) { if (String(n ?? '').trim()) dropped += 1; continue }
    if (seen.has(s)) continue
    seen.add(s)
    symbols.push(s)
  }
  return { symbols, text: symbols.join(','), dropped }
}

/* Several named lists in one file. Takes [[label, names], ...].

   A stock in two sections is kept in the FIRST one only: TradingView would
   otherwise show it twice, and the first section is the one the page chose to
   put it in — triggered before forming, fired before watchlist. */
export function tvSections(groups) {
  const seen = new Set()
  const missed = new Set()
  const parts = []
  let total = 0
  for (const [label, names] of groups || []) {
    const mine = []
    for (const n of names || []) {
      const s = tvSymbol(n)
      // counted ONCE per unmappable name, not once per section it appears in
      if (!s) { const k = String(n ?? '').trim(); if (k) missed.add(k); continue }
      if (seen.has(s)) continue
      seen.add(s)
      mine.push(s)
    }
    if (!mine.length) continue
    total += mine.length
    parts.push(`###${label}`, mine.join(','))
  }
  return { text: parts.join(','), total, dropped: missed.size }
}

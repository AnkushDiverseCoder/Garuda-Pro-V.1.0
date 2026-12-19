# My Analysis — plan (agreed with the owner, 18 Dec 2026)

One cycle on one page: **Part 1 which company → Part 2 when to act → Part 3 manage what you bought.**
Each part stays self-contained and removable. Heavy work runs once a day after the close, never live.
Nothing new goes on screen as a rule until it is backtested; new tools start as information only.

## Part 1 — Which company (done) + small additions
- Badge **"Best liquidity · Covered-call ready"**: F&O listed + high daily turnover + option strikes with real open interest.
- Tags: lot size and the money for 1 lot · next results date · F&O ban flag.

## Part 2 — When to act (done) — stays BUYING only
- No Buying | Selling switch (owner, 18 Dec 2026, after the step 1 backtest: on Strong companies a selling signal
  hardly means a fall, and exiting on it gave up money). The tested exits inside Part 2's trade tracking
  (stop, 1:3 / 1:5, higher momentum below 50) stay the "time to leave" rule.
- Add: a one-line **test result** for each pair, and a **Fibonacci** information line on each card.

## Part 3 — Manage my stock (new)
- **My Stocks list** (each person's own; Admin can pick a member): stock, buy price/date, qty, price now, P&L, **Next step** badge,
  option legs, totals (invested, value, P&L, premium earned). Click a row → the **stock's own page**.
- A stock enters by **"I bought this"** on a Part 2 card (price, stop, targets, pair filled in) or by hand. F&O and non-F&O both.
- **Daily after the close**: one **Next step** + **Why** + **Learn** box:

| Situation | Next step |
|---|---|
| Trend up | Hold, stop at … |
| Reached 1:1 | Information only (moving the stop to cost was tested: −23 % profit) |
| Reached 1:3 | Information only (booking half + trailing was tested: −20 to −24 % profit) |
| Reached 1:5 | Book the profit |
| Weekly trend turned down | Exit |
| Higher momentum resting (bearish order above 50) | Information: "resting"; optional covered call (F&O, 1 lot+) |
| Higher momentum below 50 (the tested exit) | Exit → pick a new Strong stock; or keep it with a collar (optional) |
| Results before expiry | Protective put for the event |
| Buying returns with a cover on | Buy back the call |
| Call in the money near expiry | Roll up and out, or let the shares go |
| Stop hit | Exit, with the loss in ₹ |
| Price falling | Never average down |

- **Part 3A decisions (owner, 18 Dec 2026, "go with your suggestions"):** 3A gives stock-only next steps, first match wins:
  stop hit → exit · higher momentum below 50 → exit, pick a new Strong stock · weekly trend down → exit · 1:5 → book ·
  resting above 50 → hold · below buy price → hold, never average down · else hold. 1:1 and 1:3 = information only.
  Bell when a stock's next step changes, to that person only. Stocks outside the Strong list allowed, with a tag.
  The daily check (16:10, and on the first visit after the close) uses any connected Zerodha login; nobody connected →
  "next step not updated today". Option rows of the table above come in 3B.

- Covered call, collar and protective put are **optional tools with a Learn box**, never forced by a signal.
  Strikes: call at nearest resistance / biggest call OI, at least 5 % above; put at the 2nd swing low, at most 10 % below;
  zero-cost collar first, a closer put costing up to 1 % also shown. Checks: lot size, results before expiry, thin strikes
  skipped, expiry 20–45 days out, rolling rule, tax line (exit = capital gains; premium = F&O business income).
- Option legs are recorded on the stock; the next day's guidance includes buy back / roll / expiry.
- Stock page: TradingView chart button, Fibonacci levels, Elliott "likely wave" with a confidence word, trade plan, step history,
  covered-call income so far, the next step.

## Fibonacci and Elliott Wave
- **Information only** at first, never a buy / sell rule.
- **Fibonacci** (objective: last clear swing high/low): retracement 38.2 / 50 / 61.8 %, extension 127.2 / 161.8 %.
  Part 2 info line; Part 3 levels for trailing stops, part profit and strike choice. Later it may become a rule only if a backtest
  proves it helps, and only with the owner's OK.
- **Elliott Wave** (subjective): Part 3 only, "likely wave position" with High / Medium / Low confidence. Always information only.
  The owner's idea (ride waves 1–5, move to a new stock when the weekly 5 completes) is served by the tested exit
  (higher momentum below 50); a "5-wave exit" may be tested later against it.

## Not in the plan (owner, 18 Dec 2026)
- No AI "Company report" / fundamental deep-dive prompt: we are technical investors / swing traders; Part 1's 6 checks are enough.
- No extra fundamental tags in Part 1.

## Order of work (owner's OK after each step)
1. **Backtest** — selling rules; covered call / collar vs simple holding; Fibonacci zones on buy signals (Strong list).
2. **Part 1** additions.
3. **Part 2** test-result line + Fibonacci line (no Selling switch).
4. **Part 3A** — My Stocks list + stock page + daily next step for stock-only actions.
5. **Part 3B** — option strategies (covered call, collar, protective put, roll) + Elliott information.

## Log
| Date | Step | Result |
|---|---|---|
| 18 Dec 2026 | Plan agreed | Step 1 (backtest) started |
| 18 Dec 2026 | Step 1 backtest done (`backtests/myanalysis_bt/part2_sell_bt.py`, result `part2_sell_result.txt`; 95 Strong stocks, 2014 → Oct 2026; option premiums modelled with Black-Scholes, IV = 1.1 x 20-day realised vol, sell at 95 % / buy at 105 %) | A: selling signals barely predict a fall — Monthly→Weekly 1 month median −0.3 % (STARTED) / −0.8 % (CONFIRMED) vs +1.0 % any day, gone by 3 months; Weekly→Daily no edge. B (one monthly cycle): EXIT averages 0 vs HOLD +0.8 to +2.0 %; covered call −0.4 to −0.5 % average vs hold but higher median and slightly fewer >5 % losses; collar keeps about the same average on Monthly→Weekly CONFIRMED (+0.9 / +1.1 % vs +0.8 %) and cuts the worst 5 % from −18.7 % to −12.1 % / −8.0 %. C: Fibonacci dip depth gives no steady pattern (keep information only). Owner decided: no Selling switch; options become optional tools in Part 3. |
| 18 Dec 2026 | Plan simplified (no Selling switch, no Company report) | Step 2 (Part 1 additions) started |
| 18 Dec 2026 | Step 2 Part 1 additions built (`stock_tags.py`, `/api/analysis/tags`) | Best liquidity · Covered-call ready = F&O + average daily trade ≥ ₹200 Cr (28 Strong stocks today); lot size + 1-lot value; F&O ban today; next results date or SEBI due date; F&O filter. Live option open interest not checked (needs Zerodha). Waiting for the owner's check. |
| 18 Dec 2026 | Step 3 Part 2 lines built | Test-result line per pair and per entry type; Fibonacci information line on each card (latest rise from the 60-candle low). Fibonacci appears after the next scan. Waiting for the owner's check. |
| 18 Dec 2026 | Part 3 money-rules test (`backtests/myanalysis_bt/part3_stop_bt.py`, result `part3_stop_result.txt`; Strong list, 2014 → Oct 2026, live Part 2 exits) | Stop to cost at 1:1: Monthly→Weekly +1,044R → +802R, Weekly→Daily +2,480R → +1,903R (losers 48 % → 33 % but big winners cut). Book half at 1:3 + trail: +838R / +1,893R. Both: +655R / +1,424R. All NIFTY 500 the same. Owner: drop both; 1:1 and 1:3 information only. |
| 18 Dec 2026 | Step 4 Part 3A built | My Stocks card on My Analysis (totals, Admin person picker, Add a stock / I bought this on Part 2 ENTRY cards, Edit / Sold part or full / Delete, Check now) + each stock's page (next step, Why, Learn, trade plan, momentum, Fibonacci, Part 1 facts, step history). Bell on a changed next step. Waiting for the owner's check. |
| 18 Dec 2026 | Old holding + Cash / MTF built (owner) | "From my Zerodha" lists the person's own holdings, cash and MTF apart (their average prices differ, so each is its own row). Old holding: buy price = average price (P&L only); rules start from the day it is added, stop may be above the buy price, 1:1 / 1:3 / 1:5 measured from that day's close. MTF tag + note (daily interest). Waiting for the owner's check. |
| 18 Dec 2026 | Fixes after the owner's first real use | (a) Cash/MTF split: Zerodha's average is for cash+MTF together, so cash average = (all×avg − MTF×MTF avg) ÷ cash (ITC 307.39, matches Kite invested). (b) Why text built from the real state (STARTED/below 50, which exit applies, weekly trend already down at start). (c) Short history: Slow line needs ~2 yrs of monthly candles; say so and suggest Weekly → Daily. (d) Live LTP on list + page; second check 19:00 (Kite sometimes finishes the day's candle late; BORANA showed 250.50 vs real 259.65); old-holding start price re-read each check. (e) Next month's lot size shown (ITC 1,725 → 1,975 from Jan-27) and total held across cash+MTF rows. |
| 18 Dec 2026 | Company details on the stock page (owner) | Beside the name in light colour: sector · industry · size group (Large = top 100 by market cap, Mid = 101–250, Small = rest) · LTP · market cap ₹ Cr · PE. Company details box: 52-week range, P/B, ROE, D/E, coming board meetings (purpose) and corporate actions (ex-dates), recent ones. Sources: TradingView free screener + NSE; information only, never changes the next step. |
| 18 Dec 2026 | SIP vs add-on backtest (backtests/myanalysis_bt/sip_addon_bt.py, ₹10k a buy, 95 Strong stocks, 2014–Oct 2026) | Monthly → Weekly: SINGLE 452 buys, +27.8% on money, XIRR 33.0%; SIP WHILE HELD +16.4%, XIRR 19.1% (worse); ADD-ON on a fresh ENTRY above average (max 3) +26.6%, XIRR 27.9%, rupee profit 20.9 L vs 12.6 L. Plain stock SIP 22.7% XIRR but all of NIFTY 500 gives 23.2% too = hindsight (today's survivors); NIFTY 50 (NIFTYBEES) SIP 10.6%. Suggestion: no monthly SIP into single stocks; add-on only on a fresh ENTRY. Waiting for the owner. |
| 18 Dec 2026 | Add-on built (owner: "Push and build add-on") | Add-on allowed when: a fresh Part 2 ENTRY after the buy (or after the rules started for an old holding), Strong company, price above the average of the open rows of that stock, fewer than 3 add-ons open, not already added on this ENTRY. Each add-on is its own row with its own stop, 1:5 and next step; an early (small) ENTRY = half the normal amount. Bell once per ENTRY. No monthly SIP into single stocks. |
| 18 Dec 2026 | Part 3B built (owner: "Yes, as suggested") | Options box on the stock page (F&O, at least 1 lot of the expiry month, all open rows together): strong trend = no idea; resting / weekly mixed = covered call; exit fired / below 50 / below buy price = collar (zero-cost + closer put up to 1%) and protective put; results before expiry = protective put. Expiry 20–45 days; call at biggest OI 5–15% above; put at the stop, up to 10% below; thin strikes skipped. Record legs (I did this / Record an option), close them, income booked. Daily leg guidance + bells. Learn box with the test result, margin (MTF not pledgeable) and tax line. Elliott wave dropped. |
| 18 Dec 2026 | Charts on Part 3 (owner: "beautiful statistics … light colours") | Stock page: price chart (candles or line, 1Y/3Y/All) with stop, buy / start and 1:1 · 1:3 · 1:5 lines and the bought marker; trade ladder stop → buy → targets with today's price; momentum lines Fast / Signal / Slow with the 50 line; 52-week range bar; result-at-expiry chart in each option idea. My Stocks list: where the money is (donut) and open P&L by stock (bars). Light colours, works in dark mode and on phone. Information only. |
| 19 Dec 2026 | More company facts on the stock page (owner) | Who holds the shares: last 5 quarters as stacked bars (promoter, FII, foreign parent, DII, retail up to ₹2 lakh, HNI above ₹2 lakh, others) with the change over the year; sales and net profit for 5 years with growth a year; earnings vs dividend per share, payout and yield; 5 peers closest in size in the same industry (market cap, PE, ROE, 1-year move). NSE filings + TradingView free screener; information only, never changes the next step. |
| 19 Dec 2026 | IPO list in Part 1 + Part 2 scan choice (owner: "Yes, build it") | Part 1: NIFTY 500 / IPOs switch. IPOs = every listed mainboard IPO from NSE (no SME), same 6 checks and limits; ROE worked out from yearly profit ÷ equity for new listings; periods last 6 months / 1 / 2 / 3 years or a custom from–to range; listing date, issue price and gain from issue on each row. Part 2: Scan All Strong companies (NIFTY 500 + IPOs, shared) or ★ My stars (only my starred stocks of any grade, my own scan). IPOs with too little history for a timeframe are listed as "Too new" (Monthly → Weekly ≈ 2½ years, Weekly → Daily ≈ 30 weeks). |
| 19 Dec 2026 | Clear all stars + clear Part 2 source (owner: "go with your suggestions and push it") | Part 1 ★ My stars tab: "Clear all stars" button, asks once, clears the stars of the list on screen (NIFTY 500 or IPOs). Part 2: three choices Strong NIFTY 500 · Strong IPOs · ★ My stars; Strong IPOs follow the IPO period chosen in Part 1, so both parts show the same Strong IPOs; inside My stars a filter All / NIFTY 500 / IPOs; every row tagged NIFTY 500 and/or IPO · listed date; the status line says exactly what was scanned. |
| 19 Dec 2026 | Short swing removed + Part colours (owner: "remove it from Part 2 and push it") | Daily → 75 min taken off Part 2 because it was never tested (Investing +1.31R and Swing +0.65R stay). Stocks already bought on it in Part 3 keep working. Page now shows Part 1 in a light blue band, Part 2 light violet, Part 3 light amber, each with a big number and one-line purpose. |
| 19 Dec 2026 | Market quantity rule in Part 2 (owner: "Yes, add it") | Tested 2014–2026 on the Strong list: never skip entries because of the market (those trades still made money), but while the NIFTY 50 monthly momentum lines are falling (Fast < Signal < Slow, closed month) take HALF quantity — full becomes 50%, 33% becomes 16%. Swing: −5% profit, worst losing stretch −56R → −48R; Investing: −6% profit, −42R → −32R. Part 2 shows the market line on top. Today (Nov-26 month): UP, full quantity. |
| 19 Dec 2026 | Shares line in Part 2 (owner: "small line enough as you said") | Each person types their trading capital once in Part 2 (kept on that device only). Every plan then shows how many shares to buy so a stop loses only 1% of capital, already allowing for STARTED 33% and the half-quantity market rule — e.g. ₹15 L: PNB 481 shares (≈ ₹57,229, loss ₹4,940), HCLTECH 94 shares (≈ ₹1,29,720, loss ₹14,852). No extra limits and nothing in Part 3. |
| 19 Dec 2026 | Live score of Part 2 (owner: "Start the live score of Part 2 signals") | From 19 Dec 2026 every Entry signal the daily Strong-list scan finds is written down automatically and followed to its exit with the tested rules (stop −1R, 1:5 target +5R, exit at that day's close). Part 2 shows, for Investing and Swing: signals, % won, average R a closed trade next to the tested numbers, how the open trades stand, and the full list. Nobody can pick or drop a signal; a stock that leaves the Strong list is still followed. Checked: same result as the backtest on 159 of 162 signals. Note: on the Strong list 2025–2026 were weak years in the test (Investing 2026 −0.66R, Swing −0.19R a trade), so the first months may look poor; judge after 30 closed trades. |
| 19 Dec 2026 | Alert when a held stock stops being Strong (owner: "Start the alert when a held stock stops being Strong") | After each daily check, a stock you hold that Part 1 moves down from Strong (or that leaves both lists) gets: one bell message, a yellow line at the top of Part 3, a tag "No longer Strong · since …" on its row and a note on its page. It is a warning, not a sell signal (selling on a grade drop was never tested): keep following the chart next step, but do not buy more. A drop caused only by a missing figure does not count, as in Part 1. Also fixed: Strong IPOs you hold no longer show "Not a Strong company". |
| 19 Dec 2026 | Long-term (LTCG) date in Part 3 (owner: "Start the LTCG 12-month date in Part 3") | Every open stock shows when it becomes long-term for tax (held more than 12 months): "Long-term", "Long-term in 18 days" (light blue when 60 days or less) or "Long-term from 02 Jun 27". The note under the next step says how much more tax a sale today costs (20% short-term instead of 12.5% long-term on the profit; the ₹1.25 lakh yearly exemption is not counted). When the next step is an exit it says: follow the exit — waiting for the tax date risks more than the tax saves. |
| 19 Dec 2026 | Live score hidden by default (owner: "hide and un-hide toggle button … by default it must hide it") | The Live score card in Part 2 now shows only its title with a Show button; Show opens the scores and the signal list, Hide folds it again. The choice is remembered on that device. Signals are still recorded every day even while it is hidden. |

# My Analysis — plan (agreed with the owner, 18 Dec 2026)

One cycle on one page: **Part 1 which company → Part 2 when to act → Part 3 manage what you bought.**
Each part stays self-contained and removable. Heavy work runs once a day after the close, never live.
Nothing new goes on screen as a rule until it is backtested; new tools start as information only.

## Part 1 — Which company (done) + small additions
- Badge **"Best liquidity · Covered-call ready"**: F&O listed + high daily turnover + option strikes with real open interest.
- Tags: lot size and the money for 1 lot · next results date · F&O ban flag.

## Part 2 — When to act (done) + Buying | Selling switch
- **Buying**: unchanged.
- **Selling** (same Strong list, mirror of the buy rules, closed candles only):
  - **Selling STARTED** — Red < Green < Blue still above 50 (a rest, owner's 16 Dec note) → **covered call**; non-F&O → tighten the stop.
  - **Selling CONFIRMED** — Red and Green below 50 → **exit**, or **collar** (sell call + buy put) to keep the stock.
  - Lower-timeframe trigger: momentum turns down again after a bounce, gate closed, within 5 candles.
  - Someone who does not hold it: "Don't buy now" only.
- Strikes: **call** at nearest resistance / biggest call OI, at least 5 % above price; **put** at the 2nd swing low, at most 10 % below.
  Zero-cost collar first; also a closer put costing up to 1 % of the stock value.
- Option suggestions only on **Monthly → Weekly** and **Weekly → Daily** (Daily → 75 min: hold / exit only).
- Every option suggestion checks: lot size, results date before expiry, thin strikes skipped, expiry 20–45 days out, rolling rule, tax line
  (exit = capital gains; premium = F&O business income).
- One-line **test result** for each side; a **Fibonacci** information line on each card.

## Part 3 — Manage my stock (new)
- **My Stocks list** (each person's own; Admin can pick a member): stock, buy price/date, qty, price now, P&L, **Next step** badge,
  option legs, totals (invested, value, P&L, premium earned). Click a row → the **stock's own page**.
- A stock enters by **"I bought this"** on a Part 2 card (price, stop, targets, pair filled in) or by hand. F&O and non-F&O both.
- **Daily after the close**: one **Next step** + **Why** + **Learn** box:

| Situation | Next step |
|---|---|
| Trend up | Hold, stop at … |
| Reached 1:1 | Move the stop to cost |
| Reached 1:3 | Book part, trail the rest (Fibonacci / swing lows) |
| Selling STARTED | Covered call (F&O, 1 lot+) / tighten stop |
| Selling CONFIRMED | Exit or collar |
| Results before expiry | Protective put for the event |
| Buying returns with a cover on | Buy back the call |
| Call in the money near expiry | Roll up and out, or let the shares go |
| Stop hit | Exit, with the loss in ₹ |
| Price falling | Never average down |

- Option legs are recorded on the stock; the next day's guidance includes buy back / roll / expiry.
- Stock page: TradingView chart button, Fibonacci levels, Elliott "likely wave" with a confidence word, trade plan, step history,
  covered-call income so far, the next step.

## Fibonacci and Elliott Wave
- **Information only** at first, never a buy / sell rule.
- **Fibonacci** (objective: last clear swing high/low): retracement 38.2 / 50 / 61.8 %, extension 127.2 / 161.8 %.
  Part 2 info line; Part 3 levels for trailing stops, part profit and strike choice. Later it may become a rule only if a backtest
  proves it helps, and only with the owner's OK.
- **Elliott Wave** (subjective): Part 3 only, "likely wave position" with High / Medium / Low confidence. Always information only.

## Order of work (owner's OK after each step)
1. **Backtest** — selling rules; covered call / collar vs simple holding; Fibonacci zones on buy signals (Strong list).
2. **Part 1** additions.
3. **Part 2** Buying | Selling switch + Fibonacci line.
4. **Part 3A** — My Stocks list + stock page + daily next step for stock-only actions.
5. **Part 3B** — option strategies (covered call, collar, protective put, roll) + Elliott information.

## Log
| Date | Step | Result |
|---|---|---|
| 18 Dec 2026 | Plan agreed | Step 1 (backtest) started |
| 18 Dec 2026 | Step 1 backtest done (`backtests/myanalysis_bt/part2_sell_bt.py`, result `part2_sell_result.txt`; 95 Strong stocks, 2014 → Oct 2026; option premiums modelled with Black-Scholes, IV = 1.1 x 20-day realised vol, sell at 95 % / buy at 105 %) | A: selling signals barely predict a fall — Monthly→Weekly 1 month median −0.3 % (STARTED) / −0.8 % (CONFIRMED) vs +1.0 % any day, gone by 3 months; Weekly→Daily no edge. B (one monthly cycle): EXIT averages 0 vs HOLD +0.8 to +2.0 %; covered call −0.4 to −0.5 % average vs hold but higher median and slightly fewer >5 % losses; collar keeps about the same average on Monthly→Weekly CONFIRMED (+0.9 / +1.1 % vs +0.8 %) and cuts the worst 5 % from −18.7 % to −12.1 % / −8.0 %. C: Fibonacci dip depth gives no steady pattern (keep information only). Waiting for the owner's decision on the selling side. |

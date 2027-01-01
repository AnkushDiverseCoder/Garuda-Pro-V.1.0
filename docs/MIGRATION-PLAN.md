# Garuda Pro — step-by-step transfer plan (old app → new app)

**Source:** `garuda-investment` (old app), read only and never changed.
**Target:** `garuda-pro`, branch `ui-foundation`.
**Design:** final (Be.run look). **Rules:** [`CLAUDE.md`](../CLAUDE.md) are mandatory in every cycle.

The business logic moves over **one cycle at a time**. Each cycle covers one page or one small group of pages that share logic. A cycle starts only when the owner says so and gives that page's instructions. It ends only when the owner has checked the result and ticked it off.

---

## 1. How one cycle runs

Each cycle goes through these 7 steps in order. **A step never starts before the one before it is finished.**

| # | Step | Who | Result |
|---|---|---|---|
| 1 | **Start**: the owner names the cycle and gives the instructions for its page(s) | Owner | Instructions recorded in the cycle's "Owner instructions" box |
| 2 | **Read the old code**: the old page, its backend module(s), endpoints and data files | Claude | A short **transfer card**: what moves, what changes, what is left out |
| 3 | **Confirm**: the owner reads the transfer card, then adds, removes or changes anything they want | Owner | "Go ahead" + any **add-ons** written into the cycle |
| 4 | **Build**, following the rules: backend module → shared hook → widgets / template → thin page | Claude | Code on the branch, nothing pushed |
| 5 | **Check** against this cycle's checklist, plus the standard checklist (section 3) | Claude | Every box ticked, with proof (browser checks, numbers matched to the old app) |
| 6 | **Show and ask**: Claude reports and asks *"Cycle N done. Please check. Anything to add or change?"* | Claude → Owner | The owner's add-ons, fixed in the same cycle |
| 7 | **Close**: commit; push only on the owner's "Yes, push it"; mark the cycle ✅ in the tracker | Claude, after the owner's OK | Cycle closed, next cycle unlocked |

> **Standing rule:** after every cycle Claude stops and asks the owner. It never runs on into the next cycle by itself.

---

## 2. Tracker (all cycles at a glance)

Status: ⬜ not started · 🟨 in progress · 🟦 waiting for owner check · ✅ done · ⏸️ parked

| Cycle | Area | Pages | Status |
|---|---|---|---|
| 0 | Foundation | Shared backend core + shared frontend helpers (no new page) | ✅ done 11 Dec 2026 |
| 1 | Connection & accounts | Settings: 4 tabs (Zerodha · AI · My account · Team) | ✅ done 11 Dec 2026 (real Zerodha login still to be checked on the live site) |
| 2 | Live dashboard | Dashboard (dummy hooks → live), index ticker + Today's scans + Scan results | 🟦 built 11 Dec 2026 (numbers vs old dashboard to be checked on a trading day) |
| 3 | Scanner template | ~~ScannerPage template + Breakout Scan~~ DROPPED by owner 11 Dec (Scanner = 2 option scans only) | ⏸️ |
| 4 | Standard scans | ~~Pullback, Golden Crossover, 5 EMA~~ DROPPED by owner 11 Dec | ⏸️ |
| 5 | Garuda's scans | ~~Trend Based Scan, Momentum Scan, Dual Supertrend~~ DROPPED from Scanner by owner 11 Dec | ⏸️ |
| 6 | AI option scans | **Options Buying (Intraday)** + **Options Selling (Intraday)**, each with Nifty50 · BankNifty · Sensex · Stocks (F&O) tabs | 🟦 built 11 Dec 2026 (real Claude + Zerodha run to be checked on the live site) |
| 7 | Timed plays | ~~BTST / STBT, Akhilesh Scan~~ REMOVED by owner 11 Dec (not wanted in Pro) | ⏸️ |
| 8 | Scan History | History list, open, PDF, delete — done inside Cycle 6 Parts A–C (team history, Admin Scan Analysis, evening results, Results PDF); report colours approved by owner 11 Dec | ✅ done 11 Dec 2026 (evening check on real Zerodha prices to be seen on the live site) |
| 9 | Markets I | **Sectors** (Heat Map + Sector Rotation merged, owner 11 Dec) | ✅ done 11 Dec 2026 (live numbers to be checked on the live site) |
| 10 | Markets II | FII / DII + Result Calendar (Sector/Stock History DROPPED by owner) | ✅ done 11 Dec 2026 (result-day moves + live prices to be checked with Zerodha on the live site) |
| 11 | Analysis | **Option Chain** ✅ (A market picture, B chain, C OI build-up, D option S/R walls; Nifty50/BankNifty/Sensex + every F&O stock; whole team; price-based S/R left out). **My Analysis** = the owner's own technical + fundamental stock scanner (Nifty50 / Next 50 / 100 / 500…), new name — LAST stage, only after discussion. ~~Stock/Index Trend, OI Analysis, Support & Resistance, Institutional S/R, Fundamental Scan, Near the Highs~~ removed / folded into Option Chain | 🟨 Option Chain done · My Analysis last |
| 12 | ~~Analysis II~~ | merged into Cycle 11 | ⏸️ |
| 13 | ~~Analysis III~~ | REMOVED by owner 11 Dec | ⏸️ |
| 14 | Panchang | Panchang page (+ dashboard Panchang goes live) — owner 12 Dec chose plan A–D: today + timings vs market hours, month calendar, Panchak/Amavasya/Trayodashi lists with now & next, his Nifty study, Dashboard strip, scanner note | ✅ 3186e9f |
| 15 | Trade Journal | Owner approved all 7 additions (12 Dec): log from a scan, multi-leg trades, Zerodha charges, risk in R + 2% limit, emotion & mistake tags, deeper stats, monthly PDF — plus Admin team view; F&O, equity, swing. Everything the old journal had (add/edit/close/part close/delete, Zerodha + tradebook import with review, Excel) | ✅ |
| 16 | Planning tools | Calculator — owner 12 Dec agreed every recommendation + keep Smart Invest (enhanced), Smart Trading, Zero to Hero Ladder inside the Calculator (the separate Smart Invest page stays removed). Trading tools: Position size (journal capital/risk, F&O lot, "Size this trade" from a scan), Risk & win rate (real journal win rate), Option payoff (multi-leg, live chain premiums, Zerodha margin), Charges & margin (journal charges maths), Pivot & Fibonacci (yesterday from Zerodha), Loss recovery. Money planning: Smart Invest, Smart Trading, Ladder, SIP, Lumpsum, SWP, Loan EMI. Pocket calculator in the side bar | ✅ 9c0ca46 |
| 17 | ~~Options Lab~~ | REMOVED by owner 11 Dec | ⏸️ |
| 18 | ~~ETF plan~~ | REMOVED by owner 11 Dec | ⏸️ |
| 19 | ~~Study~~ | REMOVED by owner 11 Dec | ⏸️ |
| 20 | ~~Manuals~~ | REMOVED by owner 12 Dec | ⏸️ |
| 21 | ~~Client Ledger I~~ | REMOVED by owner 12 Dec | ⏸️ |
| 22 | ~~Client Ledger II~~ | REMOVED by owner 12 Dec | ⏸️ |
| 23 | ~~Client Ledger III~~ | REMOVED by owner 12 Dec | ⏸️ |
| 24 | Stock Screener | NEW (not from the old app — owner 12 Dec: universal, Tickertape-style, NSE only, no old scanners or presets). Phase 1: 52 price & technical filters over every NSE main-board stock from a nightly Zerodha table; filter panel, Add Filters box, columns follow filters, sort, Excel, saved screens private or shared. Phase 2: fundamentals (market cap, PE, PB, ROE, growth, shareholding) built from NSE/BSE result filings | 🟦 phase 1 built (live Zerodha build to be checked) |
| — | Parked | Pages that were not in the old menu (section 6) | ⏸️ |
| — | Never carried over | Common Market View, Dec Expiry Scanner, My Stock Desk, Momentum Watchlist (old-app pages; owner 11 Dec: not wanted in Pro) | ⏸️ |

The order puts **shared things first**. Kite and the scanner template are used by many later pages, so building them once early means every later cycle reuses them. The owner may reorder any cycle; dependencies are noted in each card.

---

## 3. Standard checklist: every cycle, every page

**Rules (`CLAUDE.md`)**
- [ ] The page is **thin**: it only arranges widgets or a template and passes config
- [ ] Logic and data live in **one shared hook** (`src/hooks/`); widgets read only through hooks
- [ ] No widget imports another widget; no page imports another page
- [ ] Pages of the same kind use the **same template + same hook**, differing only by a config
- [ ] Anything that varies is a prop (title, universe, timeframe, columns, actions)
- [ ] `npm run check:rules` passes; `npm run build` passes

**Same behaviour as the old app**
- [ ] Every number matches the old app for the same input (side by side on at least one real case)
- [ ] Every button, filter, export and PDF of the old page works (or the owner chose to drop it)
- [ ] Backend endpoint paths and response shapes kept, unless the owner agreed to a change
- [ ] Admin-only / per-user access is the same as before (checked as admin **and** as a user)
- [ ] Market closed, Kite not connected, empty result and errors all show a clear message, not a crash

**Look and layout**
- [ ] Be.run look; colours only from tokens; green/red only for up/down
- [ ] Full width at 375 / 1024 / 1920 / 2560 px; no sideways scroll on phones
- [ ] Light and dark mode both readable
- [ ] No console errors

**Safety**
- [ ] No `.env`, `users.json`, `*.db` or secrets committed
- [ ] Deployment files unchanged (Dockerfile, port, `/data`, env names)
- [ ] New data files go under `GARUDA_DATA_DIR` (`/data` in Docker), same file names as the old app

**Close**
- [ ] Owner checked it and said OK
- [ ] Owner's add-ons for this cycle done and re-checked
- [ ] Committed; pushed only after "Yes, push it"; tracker updated

---

## 4. The cycles

Each card below lists what the old app has. It is filled in and confirmed at the cycle's step 2 and step 3.

### Cycle 0 — Foundation (no new page)
**Why first:** almost every later page needs Kite data, saved scans, PDFs and TradingView links.

**Transfer card (step 2, written 11 Dec 2026 from the old code)**

*Backend: copied **unchanged** (same logic, same data file names under `/data`)*

| Old file | Lines | What it does | Needs |
|---|---|---|---|
| `ctx.py` | 19 | Remembers *who* is making the request (per-user Kite + billing) | — |
| `kite_client.py` | 485 | Per-user Kite connection (shared key or own key), token reuse, login URL, connect, status, symbol/token map. Also has index quotes, heat map, trend and S/R helpers, which are switched on in their own cycles | `kiteconnect`, `user_kite.json` |
| `kite_history.py` | 84 | Daily/intraday candles from Kite | kite_client |
| `nse_client.py` | 125 | NSE website data (FII/DII, results) | `requests` |
| `sectors.py`, `stock_universe.py` | 79 + 258 | Sector map + stock universe lists | `stock_universe.json` |
| `scan_cache.py` | 75 | Keeps today's last scan per user (reopens after refresh) | — |
| `history.py` | 198 | Saves finished scan reports to Scan History | `scan_history.jsonl` |
| `usage.py` | 254 | Claude AI wallet / cost meter, own-key or prepaid mode | `api_usage.jsonl`, `api_wallet.json`, `ai_users.json` |
| `presence.py` | 110 | Who is online and what they last did (team monitor) | `presence.json` |
| `emailer.py` | 128 | Sends a report by e-mail (SMTP settings) | — |

*Backend endpoints switched on in this cycle (same paths and answers as the old app)*
- `/api/health` (adds `has_key`)
- `/api/kite/status`, `/api/kite/login-url`, `/api/kite/settings` (GET/POST), `/api/kite/connect`, `/kite/callback`
- `/api/setup/status`: is Kite / Claude set up for this user?
- `/api/symbols`
- `/api/scanner/last` and `/api/scanner/last/clear`
- Request middleware now also records *who* is calling (for per-user Kite and billing) and updates presence, exactly as the old app did.
- `requirements.txt`: adds `kiteconnect==5.0.1` and `requests==2.32.3`, the same versions as the old app. Others are added in the cycle that needs them.

*Frontend: new shared pieces (each independent, each reusable)*

| New | From old | Kind |
|---|---|---|
| `lib/api.js`: kite, setup, symbols, scan-last calls | `lib/api.js` (only these calls; each cycle adds its own) | lib |
| `lib/pdf.js`: report → printable PDF | `lib/pdf.js` (same output) | lib |
| `lib/tradingview.js`: verified NSE → TradingView names | `lib/tradingview.js` (copied unchanged) | lib |
| `hooks/useKiteStatus`, `hooks/useSetupStatus`, `hooks/useSymbols`, `hooks/useLastScan` | the same logic, spread inside old pages | hooks |
| `common/SetupBanner`: "Kite / Claude not set up → Open Settings", dismissable | `SetupBanner.jsx` | common |
| `common/KiteGate`: wraps any page that needs Kite and shows a clear "connect Kite" card instead | new; replaces repeated checks in old pages | common |
| `common/TvLink`, `common/TvWatchlist`: open a chart / copy a watchlist | `TvLink.jsx`, `TvWatchlist.jsx` | common |
| `common/PdfButton`, `common/SymbolPicker`: one button / one stock search box for every page | repeated in old pages | common |
| **Full menu**: `nav.js` gets the old 3-level menu (Markets, Scanner ▸ groups, Analysis…). The rail shows sections; a section opens a sub-menu panel in the Be.run look. Unbuilt pages show the coming-soon template with the old note | `nav.js`, `Sidebar.jsx` | layout |

*Not in this cycle:* Settings screens (Cycle 1), live dashboard numbers (Cycle 2), any scan (Cycle 3+).

**Owner decisions for this cycle (step 3)**
1. **Markdown → PDF engine:** the old app loads `marked` from a CDN at runtime. **Proposed:** install the same `marked` library as an npm package (same output; no outside script, works offline).
2. **Sub-menu panel:** proposed as a slide-out panel beside the rail (Be.run style) on desktop, and a full-screen menu sheet on phones.
3. **Usage / AI wallet:** moved now (the setup check needs it); its Settings screen comes in Cycle 1.

**Cycle 0 checklist** (plus the standard checklist)
- [x] Every moved backend module imports and runs (11 files byte-identical to the old app); endpoint answers match the old app's code
- [x] `/api/kite/status` answers (connected or not); `/api/setup/status` gives the right reason per user
- [x] Middleware: a user's call runs with *their* Kite settings; presence updates (admin + user1 seen)
- [x] PDF window opens and prints the same as the old app (headings + tables; `marked` bundled)
- [x] TradingView link opens the right symbol (stock + index; NIFTY IT → CNXIT; unknown index → no link)
- [x] Full menu: all 50 old pages reachable; sub-menu works on desktop and phone; unbuilt pages show their note
- [x] SetupBanner shows for a user without Kite and hides after dismiss (stays hidden on reload)

> Owner instructions: _Start Cycle 0 (11 Dec 2026). Transfer card approved as proposed (11 Dec 2026)._
> Add-ons: _…_
>
> **Step 5 proof:** `npm run build` + rules check passed. Checked through the API as admin and user1: health, kite status/settings/login-url, setup status, symbols (2,000+ names), scanner last/clear, the own-key error, the callback page, 401 without login, 403 for a user on admin pages. Browser at 1024 px, 375 px and dark mode: no console errors and no sideways scroll. The demo is on the signed-in **UI kit** page (`/app/ui` → "Shared app pieces"). **Not checked:** a real Kite login, because there is no Kite key on this PC; it is checked in Cycle 1 with Settings.

### Cycle 1 — Settings (decided together, 11 Dec 2026)
**Owner decisions**
- Keep **Zerodha connection**, **My password**, **User logins** and **Claude AI key**, and make them easy and professional.
- **Removed:** E-mail setup (the site is only for the owner and team), Messages to Admin, per-user AI credits, and the separate AI cost meter.
- **Four tabs:** Zerodha · AI · My account · Team (Admin only).
- **Zerodha:** one-click login. The link carries a signed note of who is logging in, Zerodha sends the browser back to `/kite/callback`, and that user is connected and returned to Settings. Paste-the-code stays as a folded fallback. A status card shows "Connected as … since 9:02 AM".
- **Team:** one table with a green online dot and last active (old "Team activity" folded in), login on/off, company Zerodha key on/off, reset password, and delete with confirmation.
- **AI:** company key or own key, plus a free **Test key** button. The whole team shares **one AI balance**: the Admin records each recharge, every scan's cost is counted, and the Admin sees a **yellow warning on every page below ₹300** (the level can be changed).

**Owner step still needed (once):** in the Zerodha Kite developer console, set the app's **Redirect URL** to `https://<new site address>/kite/callback`.

**Checked (11 Dec 2026):**
- [x] One-click link carries a signed state. The callback connects only that user; a forged state connects nobody.
- [x] Team: add / switch off (that person can't sign in) / on / delete with confirmation.
- [x] A team member is refused on Team and recharge (403) and doesn't see recharge history.
- [x] AI: recharge recorded; the warning bar shows when the balance is below the level; Test key answers clearly for a bad key.
- [x] Password: a wrong current password gives a clear message; strength bar; show/hide.
- [x] Desktop 1440 px and phone 375 px: no sideways scroll.
- [ ] A real Zerodha login (needs the Kite key and the redirect URL on the live site)

### Cycle 2 — Live Dashboard
- **Old:** `Dashboard.jsx` (543), `IndexTicker.jsx`, `Gauge.jsx`, `dashboard_data.py`, `index_analysis.py`, `/api/dashboard/indices|summary`.
- **New:** swap the dummy hooks in `hooks/useMarket.js` for live calls. **The widgets do not change.** Remove the "Dummy data" badge.
- **Cycle checklist:**
  - [ ] Indices, breadth, VIX, PCR and movers match the old dashboard at the same minute
  - [ ] Auto-refresh works
  - [ ] Clear message when the market is closed

> Owner instructions (11 Dec 2026): "start and go ahead to Dashboard".
>
> **Transfer card (11 Dec 2026)**
> - *Already live* (built in Cycle 1+, 11 Dec): 6 index tiles + India VIX (every 15 s), breadth (Nifty 500), top gainers / losers (Nifty 100), PCR, Market Trend gauge (breadth + NIFTY move + PCR), market session clock, motivation line, locked with a Connect Zerodha banner until connected.
> - *Old, not yet moved — owner decides:* (1) "My activity" cards — scans run today now; trades journaled / open trades / strategies used only after the Trade Journal cycle; (2) "My progress" badges + celebration pop-up; (3) Panchang strip — waits for the Panchang discussion.
> - *New suggestions:* (A) Today's scans — the team's latest report on each Buying / Selling tab (decision, time, who, result after 15:45), one click to the tab; (B) This month's scan results — won / lost, hit ratio, net P&L; (C) remove the made-up Desk switcher in the top bar (Admin Desk / Trader One / Trader Two) — nothing uses it; (D) delete the sample numbers file except Panchang.
> - *Check:* numbers vs the old dashboard at the same minute — on a trading day.
>
> Add-ons (owner 11 Dec: "Build A-D as recommend"): A Today's scans + B Scan results (whole team) built; C Desk switcher removed; D sample file deleted — the Panchang tiles on Market Session were made-up sample text, so they are removed too and return with the Panchang cycle on real data. Evening checker now also retries waiting results from the past 7 days.

### Cycle 3 — Scanner template + Breakout Scan
**The key cycle for the "same logic, same working" rule.**
- **Old:**
  - Frontend: `BreakoutScanPage.jsx` (356)
  - Backend: `breakout_scan.py`, `scan_cache.py`, `history.py`, `/api/scanner/swing/*`, `/api/scanner/last`
- **New:**
  - `templates/ScannerPage.jsx` and `hooks/useScan.js`, holding run, progress, last result, save to history, PDF, TV watchlist, filters and sort
  - widgets `ScanControls`, `ScanResultsTable`, `ScanSummary`, `ScanNotes`
  - Breakout becomes **one config file**: `scans/breakout.config.js`
- **Cycle checklist:**
  - [ ] Results identical to the old Breakout scan on the same day
  - [ ] Last result reloads
  - [ ] Saved to Scan History
  - [ ] PDF
  - [ ] TV watchlist export

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 4 — Pullback, Golden Crossover, 5 EMA
- **Old:**
  - Frontend: `SwingPullbackPage` (343), `GoldenCrossPage` (314), `Ema5ScanPage` (383)
  - Backend: `swing_scan.py`, `golden_cross.py`, `ema5_scan.py`
- **New:** three **config files** on the Cycle 3 template, plus any extra column or panel each needs.
- **Cycle checklist:**
  - [ ] Each matches the old results
  - [ ] 5 EMA timeframes 1H / D / W / M
  - [ ] Entry / stop / targets shown

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 5 — Garuda's Scans
- **Old:**
  - Frontend: `ConfluencePage` (967), `RotationPage` (606), `DualSupertrendPage` (338)
  - Backend: `trend_confluence.py`, `roc_context.py`, `sell_context.py`, `rotation.py`, `dual_supertrend.py`, `/api/scanner/garuda/*`
- **New:** same template, plus detail panels as widgets (trade plan, position size, reasoning, portfolio, credit note for Asif).
- **Cycle checklist:**
  - [ ] Trend Based Scan gate / GMMA / RS / TBS_RSI identical
  - [ ] Momentum ranking, tax and charges identical
  - [ ] Dual Supertrend "not measured" note kept

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 6 — AI option scans
- **Old:**
  - Frontend: `OptionScanPage` (179, used for Nifty50 selling and buying), `StockOptionScanPage` (150), `BankNiftyAnalysisPage` (95)
  - Backend: `ai_scan.py`, `prompts/`, `nifty_options.py`, `stock_options.py`, `usage.py` (API cost meter), `/api/scanner/nifty|stock|banknifty|fno-stocks`
- **New:** one `AiScanPage` template + `useAiScan` hook; 5 configs; the cost meter as a widget.
- **Owner instructions (11 Dec 2026) — REPLACE the plan above:**
  - Scanner has only two items: **Options Buying (Intraday)** and **Options Selling (Intraday)**. Every other old Scanner tab is ignored.
  - Each has 4 tabs: Nifty50 (index), BankNifty (index), Sensex (index), Stocks (F&O). The three index tabs are mandatory.
  - Use ONLY the old **Nifty50 Intraday Option Buying** prompt. Buying = that prompt word for word; only the name changes per tab.
  - Selling = the same prompt mirrored (CALL SELL / PUT SELL / SHORT STRADDLE / NO TRADE), **always hedged** (bear call spread, bull put spread, iron fly) — owner approved our suggestion.
  - Stocks: one stock at a time (owner approved). Same Claude model as the old app.
- **Built:**
  - Backend: `option_data.py` (one snapshot for NIFTY/BANKNIFTY on NFO, SENSEX on BFO, any F&O stock), `option_scan.py` (prompt name swap, Claude call, decision read-out, one-scan-at-a-time per user), `prompts/intraday_option_buying.txt` (identical to the old file), `prompts/intraday_option_selling.txt` (mirror), `POST /api/scanner/options`, `GET /api/scanner/options/stocks`; `anthropic` added to requirements.
  - Frontend: `templates/OptionScanPage.jsx`, `hooks/useOptionScan.js`, widgets `option-decision`, `scan-report`, `scan-timing`; pages `OptionsBuying.jsx`, `OptionsSelling.jsx`; old scanner addresses redirect.
- **Cycle checklist:**
  - [x] Same prompt (Nifty buying identical to the old file — checked byte for byte)
  - [x] Cost is counted per user (api_usage.jsonl row per scan)
  - [x] Clear message when the Anthropic key is missing (usage.can_spend)
  - [x] Report saved to history and kept on screen for the day
  - [ ] Real scan with live Zerodha + Claude on the live site (Sensex on BFO especially)

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 7 — BTST / STBT, Akhilesh Scan
- **Old:**
  - Frontend: `BtstScanPage` (203), `AkhileshScanPage` (227)
  - Backend: `btst_scan.py`, `akhilesh.py`, `/api/scanner/btst|akhilesh`
- **New:** use the scanner / AI template where they fit; the two-stage flow as a `Stepper`.
- **Cycle checklist:**
  - [ ] BTST around 3 PM gives the same forecast
  - [ ] Akhilesh pre-market → live master scan, both stages

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 8 — Scan History
- **Old:** `History.jsx` (470), `history.py`, `scan_history.jsonl`, `/api/history/*`.
- **New:** a list page using `DataTable`, with an open-report dialog, PDF, single and bulk delete.
- **Cycle checklist:**
  - [ ] Old history entries show (same file in `/data`)
  - [ ] Filter by scan and date
  - [ ] PDF
  - [ ] Bulk delete

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 9 — Markets I
- **Old:**
  - Frontend: `HeatMap` (107), `FiiDii` (81), `ResultCalendar` (83)
  - Backend: `/api/markets/heatmap|fii-dii|results|sectors`
- **Cycle checklist:**
  - [ ] Heat-map sector selector + indices
  - [ ] FII/DII daily numbers match
  - [ ] Result dates match

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 10 — Markets II
- **Old:**
  - Frontend: `SectorRotation` (712), `HistoryHub` (91) → `SectorHistory` (629) + `StockHistory` (708)
  - Backend: `sector_rotation.py`, `sector_history.py`, `sector_leaders.py`, `stock_history.py`, `/api/markets/sector-*|stock-*`
- **Cycle checklist:**
  - [ ] Rotation ladder, RS lines, breadth and alerts identical
  - [ ] 10-year sector and stock returns identical

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 11 — Analysis I
- **Old:**
  - Frontend: `TrendAnalysis` (221, stock and index modes), `SupportResistance` (117), `InstitutionalSR` (788)
  - Backend: `institutional_sr.py`, `/api/analysis/*`
- **New:** one Trend page template with 2 configs (stock / index).
- **Cycle checklist:**
  - [ ] Multi-timeframe trend matches
  - [ ] S/R levels match
  - [ ] 21-factor zones match

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 12 — Analysis II
- **Old:**
  - Frontend: `OptionChain` (271), `OIAnalysis` (212), `OIChangeChart`
  - Backend: `option_chain.py`, `oi_history.py`, `oi_baseline.json`, `/api/optionchain/*`
- **Cycle checklist:**
  - [ ] Chain OI / IV / change match Kite
  - [ ] OI build-up reading identical
  - [ ] OI history chart

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 13 — Analysis III
- **Old:**
  - Frontend: `FundamentalScan` (585), `NearHighs` (523)
  - Backend: `fundamental_scan.py`, `fundamentals_free.py`, the fundamentals JSON files, `highs_scan.py`, `highs_study.py`, `/api/fundamental/*`, `/api/highs/*`
- **Cycle checklist:**
  - [ ] CSV scoring against the 9 stages identical
  - [ ] Daily highs run + study

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 14 — Panchang
- **Old:** `Panchang.jsx` (259), `MoonIcon`, `panchang.py`, `/api/panchang/*`.
- **New:** the Panchang page; the dashboard's Panchang hook goes live as well.
- **Cycle checklist:**
  - [ ] Tithi / nakshatra / Rahu Kaal match for 3 cities
  - [ ] Trayodashi / Amavasya / Panchak lists

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 15 — Trade Journal
- **Old:**
  - Frontend: `TradeJournal.jsx` (967), `yearSummary.jsx`, `TaxCard`, `Celebration`
  - Backend: `journal.py`, `journal.db`, `broker_import.py`, `/api/journal/*`, `/api/admin/journal`
- **Cycle checklist:**
  - [ ] Existing journal.db trades show
  - [ ] Add / edit / delete
  - [ ] Stats identical
  - [ ] Broker import
  - [ ] Excel export
  - [ ] Admin view of all journals

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 16 — Calculator & Smart Invest
- **Old:**
  - Frontend: `Calculator.jsx` (2,713), `SmartInvestPage` (1,837), `SmartInvestIntro`, `QuickCalc`, `PlanChart`, `PlanArt`, `Charts`, `lib/smart-invest.js`, `lib/investReport.js`
  - Backend: `calc_plans.py`, `/api/calc/plans`
- **New:** each calculator becomes its own widget; Calculator and Smart Invest share the engine hook.
- **Cycle checklist:**
  - [ ] Position size, risk, SIP, SWP and EMI results identical
  - [ ] Smart Invest milestones and scenarios identical
  - [ ] Saved plans load

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 17 — Options Lab
- **Old:**
  - Frontend: `ScenarioLab` (779), `PaperDesk` (1,058), `Scorecard` (328), `lib/black-scholes.js`, `lib/options-engine.js`
  - Backend: `paper_desk.py`, `paper_desk_job.json`, `/api/paper/*`
- **Cycle checklist:**
  - [ ] Payoff / Greeks identical
  - [ ] Paper desk is per user
  - [ ] Walk-forward is blind
  - [ ] Scheduled marking job
  - [ ] Record counted the same way

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 18 — ETF Se Sthir Bhavishya
- **Old:** `EtfPlan.jsx` (837), `etf_plan.py`, `etf_analysis.py`, `/api/etf/*`.
- **Cycle checklist:**
  - [ ] Ten-sector slices
  - [ ] Signals (RS, Supertrend, RSI) identical
  - [ ] Both profit rules
  - [ ] Positions and journal carried over

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 19 — Walk in Knowledge Garden
- **Old:** `Education.jsx` (321) + `education/` (41 sessions + curriculum).
- **New:** one `LessonPage` template; each session is content only.
- **Cycle checklist:**
  - [ ] Every session opens
  - [ ] Progress / completion
  - [ ] The withdrawn session stays withdrawn

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 20 — Manuals
- **Old:** `Manual.jsx` (900), `GARUDA_DOCS` PDFs.
- **Cycle checklist:**
  - [ ] Manual readable on screen
  - [ ] PDF downloads
  - [ ] Zerodha / API guide

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 21 — Client Ledger I (masters)
- **Old:**
  - Frontend: `ledger/Establishments` (573), `ledger/Setup` (410), `lib/ledger-dates.js`
  - Backend: `ledger.py`, `ledger.db`, `/api/ledger/clients|heads|banks`
- **Cycle checklist:**
  - [ ] Existing ledger.db shows
  - [ ] Bulk upload template
  - [ ] Heads/banks admin-only

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 22 — Client Ledger II (daily work)
- **Old:**
  - Frontend: `ledger/Entries` (429), `ledger/BankImport` (442), `ledger/Reconcile` (409)
  - Backend: `ledger_bank.py`, `/api/ledger/entries|bank`
- **Cycle checklist:**
  - [ ] Entry posting
  - [ ] Statement upload auto-matches
  - [ ] Approve flow
  - [ ] Reconciliation proof agrees

> Owner instructions: _…_
> Add-ons: _…_

### Cycle 23 — Client Ledger III (reports & close)
- **Old:**
  - Frontend: `ledger/Compliance` (495), `PartyLedger` (288), `Aging` (358), `TrialBalance` (219), `MonthEnd` (372)
  - Backend: `ledger_compliance.py`, `ledger_reports.py`, `/api/ledger/compliance|party|aging|trial-balance|fee-run|periods|statement|audit`
- **Cycle checklist:**
  - [ ] Every report matches the old one for the same month
  - [ ] Fee run
  - [ ] Month close locks
  - [ ] Audit trail

> Owner instructions: _…_
> Add-ons: _…_

---

## 5. Menu

The old menu (`nav.js`) has 3 levels: section → group → page. The new app keeps **one menu file**, `src/nav.js`, as the single source for the left rail, the phone tab bar and the routes. As each cycle lands, its pages are added there. The rail shows the main sections; a section's own pages open in a sub-menu panel, which is built in **Cycle 0** using the Be.run look.

## 6. Parked: pages in the old code but **not** in the old menu

These are carried over only if the owner asks.

| Old file | What it is |
|---|---|
| `MonthlyStrategy.jsx` + `PositionMonitor.jsx`, `monthly_strategy.py`, `positions.py`, `/api/monitor/*`, `/api/monthly/*` | Replaced by the ETF desk on 31 Aug 2026 |
| `scanner/BeesScanPage.jsx` | Not routed |
| `scanner/SipBacktest.jsx` | Not routed |
| `invest/Register.jsx` | "Book of things owned for years", not routed |
| `intraday_lab.py`, `intraday_lab/` | The intraday 300-trade lab (old branch `intraday-300-trade-lab`, still in progress there) |
| The withdrawn Nifty–Gold strategy (menu entry removed 26 Aug 2026; `education/s12_withdrawn_nifty_gold.jsx`) | Withdrawn by the owner pending a rebuild; code kept in the old repo |

## 7. Data: decide before Cycle 1

The old app keeps its data in `GARUDA_DATA_DIR` (`/data` in Docker):
- `users.json`
- `journal.db`, `ledger.db`
- `scan_history.jsonl`
- the paper desk, ETF and wallet JSON files

The new app reads the **same file names** from the **same folder**. **Owner to choose one:**
- **A.** The new Dokploy container mounts the **same `/data` volume**. Every user, journal and ledger entry appears in the new app at once (but both apps then write to the same files while both are running), or
- **B.** **Copy** the volume once at switch-over day; the old app stays as it is until it is retired.

## 8. Cycle log (newest at the top)

| Date | Cycle | What landed | Commit | Owner OK |
|---|---|---|---|---|
| 19 Dec 2026 | My Stocks page, more company facts (owner: "shares holding FII/DII/HNI/Retail, peers, 3 to 5 year net profit, dividend"): `company_info.more()` + `GET /api/analysis/company/{symbol}/more` + `useCompanyMore`. Shareholding from the NSE quarterly XBRL filings (last 5 quarter ends; promoter, FII = foreign institutions minus FDI, foreign parent FDI, DII, retail up to ₹2 lakh, HNI above, others), 5 financial years of sales / net profit / EPS / dividend per share + payout, yield, margin from the TradingView free screener, peers = 5 closest in market cap in the same industry. New ui charts `ShareStack`, `ColumnBars`. Boxes fill the empty corner (3-column grid). Information only. |
| 19 Dec 2026 | My Analysis Part 1 IPO list + Part 2 scope (owner: "Yes, build it"): new `ipo_list.py` — every listed mainboard IPO from NSE `public-past-issues` (SME left out), graded with the same 6 checks / limits (`quality_list._grade`), ROE worked out as yearly net profit ÷ equity when the screener has none (`roe_calc`), price tag vs NIFTY 500 industry middle PE, listing date / issue price / vs issue / age; `?source=ipo` on the quality GET, refresh and export; screen: NIFTY 500 | IPOs, periods 6 m / 1 y / 2 y / 3 y / custom. Part 2: shared scan = Strong of both lists (IPO badge); new scope `stars` (`?scope=stars`) scans only my starred stocks of any grade, saved per person (`entry_scan_stars/`), re-scanned when the stars change; pairs without enough history listed as "Too new". |
| 19 Dec 2026 | My Analysis follow-up (owner: "go with your suggestions and push it"): Part 1 "Clear all stars" (asks once; clears the stars of the list on screen) via new `POST /api/analysis/stars/clear` + `quality_list.clear_stars`. Part 2 scan choice is now Strong NIFTY 500 · Strong IPOs · ★ My stars (with All / NIFTY 500 / IPOs filter); each list keeps its own Part 1 grade (`n500_strong` / `ipo_strong` on scan rows), Strong IPOs follow the Part 1 IPO period (shared `useIpoPeriod`, kept on the device); rows tagged NIFTY 500 / IPO · listed date; status line names exactly what was scanned. |
| 19 Dec 2026 | My Analysis (owner: "remove it from Part 2 and push it" + light colour per Part): Daily → 75 min taken off the Part 2 scan (never tested; `ENTRY_PAIRS` now 2 pairs, `ALL_PAIRS` keeps d75 only for labels of stocks already bought on it in Part 3; backend untouched). New `components/common/PartSection.jsx`: light-tinted band with a numbered header — Part 1 blue, Part 2 violet, Part 3 amber (chart tokens, light + dark); top Part 1 / Part 2 summary cards tinted to match; inner titles no longer repeat the Part number. |
| 19 Dec 2026 | Part 2 market quantity rule (owner: "Yes, add it"): `entry_scan._market()` reads NIFTY 50 daily from Kite (cached like the stocks, file `_NIFTY50`), groups closed months, momentum lines; bearish order → `half: true`, saved in every scan as `market`. Screen: market line (UP/MIXED full quantity · DOWN take half) and Qty Full → Half (50%), 33% → 16% via `qtyNow()`. Test: `backtests/myanalysis_bt/part2_market_bt.py` — hard skips always lost profit; half size in a bearish NIFTY month: Swing worst fall −56→−48R for −5% profit, Investing −42→−32R for −6%. |
| 19 Dec 2026 | Part 2 shares line (owner: "small line enough"): `useCapital()` in useEntryScan keeps each person's trading capital in localStorage `garuda:capital` (this device only); `sharesFor()` = capital × 1% × size (Full 100% / 33%, halved by the market rule) ÷ (buy − stop). Entry scan shows a capital box under the market line and every plan adds "Buy N shares (≈ ₹money) · loss if stop hits ₹loss". No limits, no Part 3 change. |
| 19 Dec 2026 | Part 2 live score (owner: "Start the live score of Part 2 signals"): `entry_scan` writes every entry of the SHARED scan whose entry candle is on/after `SCORE_SINCE` 2026-12-19 into `entry_scan_score.json` (once, key pair|symbol|date) and on every later daily scan re-runs `_track` until it closes (stop −1R, 1:5 +5R, exit at close); stocks that left the Strong list are still followed. `GET /api/analysis/entry/score`; `useEntryScore()`; new widget `entry-score/EntryScore` under the entry scan (per-pair signals, won %, avg R vs tested, open standing, full list). Checked against part2_refine_bt on 60 stocks: 159/162 same R. |
| 19 Dec 2026 | Part 3 Strong-lost alert (owner: "Start the alert when a held stock stops being Strong"): `my_stocks._grades()` reads BOTH Part 1 lists (Strong IPOs no longer show "Not a Strong company"); in the daily check `_strong_watch` marks `strong_seen`, and sets `strong_lost {date, grade}` once when Part 1 logs a move from Strong after the buy date or the stock leaves both lists (a grade dip from a missing figure is ignored, as in Part 1); one bell; cleared if Strong again. Screen: yellow banner listing them, row tag "No longer Strong · since", note in the stock page. Information only — no sell rule (never tested). |
| 19 Dec 2026 | Part 3 LTCG date (owner: "Start the LTCG 12-month date in Part 3"): `useMyStocks.ltcgInfo()` = buy date + 12 months + 1 day per row (add-on / MTF rows keep their own date); extra tax today = profit × 7.5% (20% STCG vs 12.5% LTCG, ₹1.25 L exemption left out). Row tag "Long-term" / "Long-term in N days" (light blue within 60 days) / "Long-term from …"; `ltcgNote()` in the step notes, and on an exit step it says follow the exit. Frontend only. |
| 19 Dec 2026 | Live score hidden by default (owner: "by default it must hide it"): EntryScore shows only its title line with a Show / Hide button; the choice is kept in localStorage `garuda:live-score-shown` (this device). |
| 19 Dec 2026 | Calculator tables in accounting colours (owner: withdrawn red, interest green, light and professional): CalcTable column `money: 'out' | 'gain'` puts the value in a light red / green pill (gain turns red if negative), the totals row too; used in SWP and Smart Invest year tables. |
| 19 Dec 2026 | Accounting colours in every calculator table (owner: "all section under the calculator"): costs, interest paid, tax, charges, withdrawals = light red pill; growth, gains, profit = light green (red if negative); CalcTable `money` may also be a row function (Risk win/lose). EMI, SIP/Lumpsum, Smart Invest, Smart Trading, Ladder, Charges, Position, Risk. |
| 19 Dec 2026 | Trade Journal P&L in light accounting pills (owner: same colours as the calculator): `plPill` in lib/journal; Trades list net P&L, leg P&L, Register net P&L, Team net P&L + mistakes cost. Headline totals stay coloured text. |
| 20 Dec 2026 | My Analysis Part 2: "Early reversal" button beside the Part 2 title (count of new stocks; list opens in a side panel). Owner's reversal setup on the daily chart: Red <= 25, bullish divergence, Red out of the zone with R>G>B, close below the KISS line; stop = panic low, 1:3 / 1:5, 33% qty. backend reversal_scan.py runs inside the daily Part 2 scan; test backtests/myanalysis_bt/reversal_bt.py (+0.41R a trade at 1:3). ON TRIAL. |
| 20 Dec 2026 | My Analysis Part 2 split into three choices (owner): 1 Trend Pullback (the existing entry scan, renamed), 2 Early Reversal (full scan screen like Part 2: same stock list choice, capital, scan, New/Running/Target/Stop filters, rows with plan + I bought this, own live score from 21 Dec 2026), 3 Family Agrees (coming soon). Shared pieces moved to common ScanBits (ScanScopeBar, CapitalBox) + useScanBase; Part 3 follows Early Reversal trades (pair rev: stop / 1:5, 1:3 noted). Small header button removed. |
| 20 Dec 2026 | My Analysis Part 2 choice 3 Family Agrees built (owner): Grandfather monthly RSI and Father weekly RSI at 60+ (closed candles), Son daily RSI gives a dip buy (back above 45 after a dip) or momentum buy (above 60); stop 10-day low, exit when weekly RSI below 60, full quantity. RSI 9 default, RSI 14 setting on the screen (both worked out by the daily scan, backend/family_scan.py). Filters Buy/Get ready/Running/Wait/Avoid, own live score for both settings from 21 Dec 2026, Part 3 follows pair gfs with the Father exit. Early Reversal rows get a Grandfather weak badge. Shared ScanNowBar + FilterChips in common ScanBits. |
| 30 Dec 2026 | Dashboard: Sector Rotation card (owner) in place of Today's motivation: top 3 Money In and top 3 Money Out sectors with today and 1 week change, same data and rules as the Sectors page (useSectorMoney in hooks/useSectors.js, widgets/sector-money). A row opens that sector, See all sectors opens the full page. The rotation endpoint now builds once for many people at the same time. Motivation widget kept in the code, not shown. |
| 31 Dec 2026 | My Stocks page of a bought stock: "What to do now" table (hold, full exit, part profit, average / add, protect with a put, covered call) with the state, the rupee effect and what would change it, plus a "Watch next" line. No new rule: logic in `hooks/useActionBoard.js`, shared table `components/common/ActionBoard.jsx`; the server adds the stock's share of all bought stocks and always prices the put and the call |
| 31 Dec 2026 | "What to do now" table: Hide / Show (remembered on the device) and a Reasons part for every action: what to do step by step, the rule behind it, then EMA 20 / 50 / 200, RSI on three timeframes, support / resistance, Fibonacci, an Elliott wave guide, company numbers and events. They explain the action, they never change it (`backend/stock_facts.py`, `lib/stockReasons.js`, `hooks/useActionBoard.js`). The wave guide was tested on 40 stocks and gave no steady edge, so it is neutral information |
| 31 Dec 2026 | **Option scan result shown both ways** (owner: "Yes, show both") | When the safety exit (spot invalidation level) closes a trade, `scan_results.py` now also keeps the result without it (stop loss, target and time exit only) as `plain`. Shown on the report, Scan Analysis, the Results PDF ("Does the safety exit help?") and the Excel ledger. The main result and the hit ratio are unchanged: 3,000 random trades gave the same answer as the old checker. |
| 1 Jan 2027 | **Download PDF on Scan History** (owner: "Yes, add it") | One button for everyone saves the list as shown: same filters, the six boxes, every scan day by day, and the result without the safety exit where there is one. `widgets/history-list/HistoryPrint.jsx` (paper) and `parts.jsx` (shared with the screen); `/api/history/list` now also sends the `plain` result. |
| 18 Dec 2026 | My Analysis Part 3 charts (owner: "beautiful statistics … light colours"): plain-SVG `components/ui/fin-charts.jsx` — `PriceChart` (candles / line, stop, buy or start, 1:1 / 1:3 / 1:5 lines, bought marker, hover OHLC, range 1Y/3Y/All), `MomentumLines` (Fast / Signal / Slow on 0–100 with the 50 line), `TradeLadder`, `RangeBar` (52-week), `PayoffChart` (option result at expiry). Theme tokens `--chart-1…6` (validated palette, red/green kept for up/down). My Stocks list: value donut + open P&L bars by stock. Endpoint `GET /mystocks/{id}/chart` (10-min cache), hook `useStockChart`. |
| 18 Dec 2026 | My Analysis Part 3B — options on held stocks (owner: "Yes, as suggested"): `option_ideas.py` picks the idea from the next-step state (strong trend = none; resting / weekly mixed = covered call; exit fired / below 50 / below buy = zero-cost collar + collar with a closer put + protective put; results before expiry = protective put), F&O and at least 1 lot of the chosen expiry (all open rows together), expiry 20–45 days, call at biggest OI 5–15% above, put at the stop up to 10% below, thin strikes skipped; live Kite chain, 5-min cache. Recorded legs on the row (`legs`), daily guidance + bells (buy back at 80% earned or momentum back, roll / let go when ITM in the last week, expiry 2 days before), option income booked / open. Endpoints `GET /mystocks/{id}/options`, `POST /mystocks/{id}/legs`, `POST …/legs/{leg}/close`, `DELETE …/legs/{leg}`; `OptionLegDialog`, `useStockOptions`. Elliott wave dropped (owner). |
| 18 Dec 2026 | My Stocks add-on (owner, after the SIP vs add-on backtest): each check also runs the Part 2 ENTRY test; a fresh ENTRY after the buy on a Strong stock, price above the average of the open rows, fewer than 3 add-ons open = "Add-on allowed" (list badge, box on the stock page with own stop and 1:5, bell once per ENTRY). "I bought the add-on" saves a separate row (`addon`) with its own next step. `my_stocks.addons`, check field `fresh_entry`, row field `addon_box`. No monthly SIP into single stocks. |
| 18 Dec 2026 | Labels light, no black (owner): Badge `ink` variant is now a light blue tint (`--info` / `--info-soft`, light + dark) everywhere — Best liquidity · Covered-call ready, F&O lot tags, Time exit, Selling, Connected, Admin. Buttons unchanged. |
| 18 Dec 2026 | My Stocks page — company details (owner): light line beside the name (sector · industry · Large / Mid / Small cap by NSE market-cap rank 100 / 250 · LTP · market cap in Cr · PE) and a Company details box (52-week high / low, price / book, ROE, debt / equity, coming board meetings with purpose and corporate-action ex-dates, recent ones). New `company_info.py` (TradingView free screener + NSE board-meetings / corporate-actions, 6 h memory cache), `GET /api/analysis/company/{symbol}`, `useCompanyInfo`. Works for any NSE stock. |
| 18 Dec 2026 | My Stocks fixes: cash / MTF average split (Zerodha average is for both together), Why text from the real momentum state and the exit that applies, short-history note (monthly Slow line needs ~2 years), live LTP (Kite quote, 60 s), second check at 19:00 + old-holding start price re-read each check, next month's lot size (`stock_tags.lots_ahead`) and total held across cash + MTF rows. |
| 18 Dec 2026 | My Analysis Part 3A — old holdings and Cash / MTF: "From my Zerodha" on My Stocks lists the person's OWN holdings (cash and MTF apart, each with its own average price) to add with one click. Old holding = average price kept for P&L, but the next-step rules start from the day it is added (no false exit from old history), the stop may be above the buy price, 1:1 / 1:3 / 1:5 measured from that day's close. MTF tag and note (Zerodha margin funding, daily interest). `my_stocks.zerodha_holdings`, `GET /api/analysis/mystocks/zerodha`, fields `old`, `track_from`, `start_price`, `funding`; MyStockDialog old-holding switch + Paid with; MyStocks `ZerodhaPicker`. |
| 18 Dec 2026 | My Analysis Part 3A — My Stocks: each person keeps the stocks they bought ("I bought this" on a Part 2 ENTRY card, or any NSE stock by hand; Admin can view a member or the whole team). After the close (16:10 job, or the first visit after the close, with any connected Zerodha login) each stock gets ONE next step from the tested Part 2 exits: stop hit → exit, higher momentum below 50 → exit, weekly trend down → exit, 1:5 → book, resting above 50 → hold, below buy price → hold (never average down), else hold; 1:1 and 1:3 are information only (tested: moving the stop to cost −23 % profit, booking half at 1:3 −20 to −24 %). Bell to that person when the step changes. Stock page: next step + Why + Learn, trade plan, momentum, Fibonacci, Part 1 facts, step history; Sold (part/full) books the P&L. `my_stocks.py` (data `my_stocks.json`), `/api/analysis/mystocks…` in analysis_api.py, jobs.py 16:10, `useMyStocks`, common `MyStockDialog`, widgets `my-stocks`, `my-stock-detail`, page `MyStock` (`/app/analysis/mine/stock/:id`). |
| 18 Dec 2026 | My Analysis Part 2 (still Buying only): each pair's line now gives its test result (Strong list 2014 → Oct 2026, live exits: Monthly → Weekly 795 trades 52% won +1.31R, Weekly → Daily 3,798 trades 38% won +0.65R, Daily → 75 min not tested), each signal shows the test result of its entry type, and every card has a Fibonacci information line (latest rise from the lowest point of the last 60 candles: dip zones 38.2 / 50 / 61.8 %, levels above 127.2 / 161.8 %, how deep the dip went). Information only. `entry_scan._fib` (new `fib` field, no VERSION change — shows after the next scan), `testLine` + `test` in useEntryScan, EntryScan `FibLine`. |
| 18 Dec 2026 | My Analysis Part 1 information tags (not part of the 6 checks): "Best liquidity · Covered-call ready" (F&O + 90-day average daily trade ≥ ₹200 Cr; 28 of the Strong list today), F&O lot size and ₹ value of 1 lot, "F&O ban today" (NSE fo_secban.csv), next results date (NSE board-meeting calendar; else the SEBI due date), and an F&O filter (F&O only / best liquidity). Plan simplified with the owner: Part 2 stays Buying only, no AI company report. `stock_tags.py`, `GET /api/analysis/tags`, `useStockTags` in useQualityList.js, QualityList `TagLine`. |
| 18 Dec 2026 | Dashboard → Top Movers gets a third tab "Intraday 5": five cash-intraday stocks (SHRIRAMFIN, HINDALCO, COFORGE, BHEL, DLF; spares BANKBARODA, ADANIENT, M&M, TRENT on "Show spares") with opening range, VWAP side, vs Nifty, in play, and BUY / SELL setups from the two approved rules (ORB + VWAP, VWAP pullback; target 1.5R, SL to cost at 1R, quantity for ₹1,000 risk, max 2 setups a day, no entry after 1:30, exit 3:10). Checked once per finished 5-min candle; information only, no orders, no paper record. Bell: each setup on the main five; Admin reminder on the 1st–3rd to recheck. Settings → Intraday 5 (Admin): edit the list + 5-year check (beta, daily move, turnover per year). `intraday_five.py`, `GET /api/dashboard/intraday-five`, `/api/admin/intraday-five/list|check`, `useIntradayFive`, widgets `intraday-five`, `settings-intraday-five`; TopMovers takes `extraTabs`. |
| 17 Dec 2026 | Dashboard Today's scans + Scan results now show ONE person: the one looking by default ("Me"), a team member, or "Whole team" (the old shared board) — one picker, the same pick on both cards. Chips show who scanned today; under each tab a line links to a teammate's scan of the same tab today. A box opens that exact report in Scan History. Scan pages, reports, PDFs and the result check unchanged. `scan_board.py`, `GET /api/dashboard/scans?member=`, `useScanBoard`, common `PersonPicker`. |
| 17 Dec 2026 | Option reports (scan page + Scan History): new strip ABOVE the report, never inside it or its PDF — TradingView buttons for the spot chart (5-min) and each option leg (verified forms NSE:NIFTY261222P25700, BSE:BSX… for SENSEX, dash → _ for stocks; "&" names get none), and an opt-in momentum check (1-hour trend + 5-min entry, RSI 9 / EMA 3 / WMA 21, only candles closed by the scan time) compared with the report's direction. Information only: scan, prompt, report, PDF and result check unchanged. `momentum_check.py`, `GET /api/pro/momentum`, `useMomentumCheck`, widget `report-chart-check`. |
| 16 Dec 2026 | Panchang: Sunrise tile now golden dawn (yellow → peach) with a gold sun icon; Sunset tile evening dusk (coral → violet) with a coral icon. Colour tokens only. |
| 16 Dec 2026 | My Analysis Part 2: exit only when the higher lines fall below 50 | Owner: "what you suggest is good to update or just we are complicating our system … if you suggestion is in favor for updating then please go head". From the owner's HM Fair Note (a bearish order still above 50 is a rest, not a sell). Tested first (backtests/myanalysis_bt/part2_refine_bt.py, NIFTY 500 daily 2014–Oct 2026): Strong list Monthly→Weekly +0.91R → +1.31R a trade (total +540R → +844R), Weekly→Daily +0.43R → +0.65R (+1,162R → +1,926R); all 500 the same way; win rate −2 points, trades held longer. Only this one change was made: the higher-timeframe exit now needs Fast AND Signal below 50 (a trade that started with the higher lines below 50 keeps the old exit until they have been above 50). New higher state "Resting above 50" (hold, no new entry). entry_scan VERSION 2 (old results rebuilt). Not taken: confirmed = slow line rising (small gain), exhaustion exit (worse), extra resting-on-land entries, thrust and land/water labels (more rules for little gain). | (this commit) | ✅ owner said go ahead |
| 16 Dec 2026 | Swing Scan removed | Owner: "remove the swing scan from analysis as there is no use of this i dont want use multiple". Removed: the Analysis menu item "Swing Scan (Stocks)", page `/app/swing`, widget `swing-scan`, hook `useSwing`, `backend/swing_trades.py`, routes `GET /api/swing` and `POST /api/admin/swing/run`, the 15:50 evening swing job and its alert, the Scan Scorecard's swing row, and the journal's "Log this trade" from a swing pick. Old journal trades that came from a swing pick stay; their link shows "Scan report removed". `backend/swing_scan.py` (from Garuda Investment) stays — Sector Leaders uses it. | (this commit) | ✅ owner asked |
| 16 Dec 2026 | Trade Journal: daily notes, weekly review, one-page monthly report | Owner: "Start with No. 5 & 6 both after complete Push it". No. 5 — new `journal_notes.py` (tables `day_notes`, `week_reviews` in journal_pro.db) and a new **Review** tab: week picker; the week's numbers (net P&L, win rate, R, mistakes cost; best / worst trade, daily rules broken, money left on the table, plan kept); one card per day (Mon–Fri, plus a weekend day that had trades) with its P&L and my note — market (Trend up / Trend down / Sideways / Volatile / Event day), how I felt, a note and the lesson; and the weekly review (what went well / what went wrong / one rule for next week). Last week's rule shows at the top of this week. Saturday 10:00 a phone/bell reminder to write the review (jobs.py). Admin sees a member's review read-only. Routes `GET /api/journal/review`, `PUT /api/journal/notes/{day}`, `PUT /api/journal/review/{monday}`. No. 6 — "Monthly PDF" now prints a one-page `JournalMonthReport` (numbers, day-by-day calendar, mistakes' cost, best/worst, daily rules, money left, planned vs actual, scan vs own, the month's lessons) and the trade register on page 2. Script- and browser-tested on a test copy. | (this commit) | ✅ "Start with No. 5 & 6 both after complete Push it" |
| 16 Dec 2026 | Trade Journal: planned vs actual R | Owner: "Start with No. 4". `journal.planned_r`: for a one-leg trade with a stop loss AND a target, planned R = (target − entry) ÷ (entry − SL), signed for BUY/SELL (none if either side is not positive). Every trade now carries `planned_r`. Trade form: the Target box shows "Plan: risk 1 : reward X" live. Trades list: "plan XR" under the R; details: Planned R and "Got … (N% of plan)". Insights: new "Planned vs actual" panel — average planned, average got, winners planned → got, % of plan kept, and five groups (reached the target / profit before target / small loss before stop / stopped at the plan / lost more than the stop, ±10% at the stop and 95% of plan for the target) with their count and P&L. Script- and browser-tested. | (this commit) | ✅ "Start with No. 4" |
| 16 Dec 2026 | Trade Journal: chart pictures on a trade | Owner: "Start with No. 3". New `journal_images.py`: a trade's details panel takes chart screenshots — paste (click the box, Ctrl+V), drag in, or Add picture — marked At entry / At exit / Other. The browser shrinks each picture to 1600 px (WebP/JPEG) first, so the server needs no image library. Stored in `<data>/journal_images/<user>/`, listed on the trade (`trades.images`); 6 a trade, 4 MB each, PNG/JPEG/WebP checked by the file's first bytes. Shown as thumbnails (click = large); the row shows a picture count. Owner adds/removes; the Admin can view a member's. Deleting a trade deletes its pictures; the backup zip now includes them. Script-tested (bad files refused, other user blocked, backup, delete) and browser-tested (paste, large view). | (this commit) | ✅ "Start with No. 3" |
| 16 Dec 2026 | Trade Journal: daily rules | Owner: "Start with No. 2". Risk settings now also hold three daily rules (empty = no rule): max trades a day, stop after N losing trades, max loss a day ₹ (`settings` table, new columns). `journal.guard_day` = today's trades / losing trades / P&L booked and the rules already reached; `GET /api/journal` returns it as `today`. New `DayGuard` widget on the journal page: "Stop for today" (red) / "Careful — one more" / within rules, with a button to change the rules. The trade form warns (does not block) when a new trade for today is added after a rule is reached. Insights: new "Daily rules" panel — days traded on after a rule, trades taken after the limit and what they made, the last 10 such days. A rule counts only trades closed before the new trade's entry. Script- and browser-tested on a test copy. | (this commit) | ✅ "Start with No. 2" |
| 16 Dec 2026 | Trade Journal: money left on the table | Owner: "Start with No. 1". New `trade_excursion.py`: for every CLOSED INTRADAY trade, real Zerodha 5-minute candles of each leg → best and worst P&L while held (one leg: candle highs/lows; many legs: whole position at each 5-min close) and "if you had held on" (from the exit, the trade's own SL and target are watched — SL and target in one candle = SL — else the 3:15 pm close; many legs: 3:15 pm close); left = held − what you made, before charges. Owner's Zerodha first, then the Admin's; expired contract = no-data; swing/positional not measured yet. Stored on the trade (`journal.trades.excursion`, cleared on edit). Runs by itself 15:40 and every 15 min till 20:00 on trading days (jobs.py) for the last 7 days; "Work it out" button in a trade's details (`POST /api/journal/trades/{id}/excursion`). Insights: new "Money left on the table" panel (left, saved, best possible vs made, the "Exited early" tag's cost). Tested with fake candles (target-after-exit, SL-after-exit on a SELL, Zerodha off, edit clears) and in the browser on a test copy. | (this commit) | ✅ "Start with No. 1" |
| 16 Dec 2026 | Trade Journal: Risk worked out for every trade | Owner: "why this risk column shows 5311.00 when there is different price when buying or selling with different stoploss" → "Yes, fix it". Before: a trade logged from a scan kept the scan's own risk (three 16 Dec trades, 65 and 130 qty, all showed ₹5,311), so R was wrong too. Now (journal.py): a one-leg trade with a stop loss always saves risk = (entry − SL) × qty, worked out again on every save; a typed risk is used only for many legs or no SL. Saved trades fixed once on start-up (`migrated` row `risk_from_sl`). Trade form: the Risk box shows that figure, read-only, when it comes from the SL. Script-tested (old ₹5,311 row → ₹1,950; 130 qty → ₹3,900, R 0.67; no SL keeps the typed figure). | (this commit) | ✅ "Yes, fix it" |
| 14 Dec 2026 | Waiting scan results re-checked by themselves | Owner: "yes i want to the result to be perfect as any can connect it". Before: results were checked once at 3:45 pm; a scan whose check found no Zerodha connected waited until the next day's 3:45 pm run. Now (scan_results.py): every 5 minutes, a result still WAITING from the past 7 days (today's only after 3:45 pm) is checked again as soon as the Zerodha of the member who ran it, or the Admin's, is connected — at most every 15 minutes. Dashboard card text: "result waiting — checks by itself once Zerodha is connected". Tested on sample scans (nobody connected → waits; member connects → checked; before 3:45 → waits). | (this commit) | ✅ "yes i want" |
| 14 Dec 2026 | My Watchlist removed | Owner: "remove my watchlist as this feature i dont think will be useful — please i request you to please remove this". Removed: the My Watchlist menu item and page (/app/watchlist), its widget and hook, the server routes, the 5-minute price check, the watchlist alert choice in Alerts, and "Set alert" in the Dashboard Top Movers menu (Open chart and Run a scan stay). Kept: news on shares a member holds (fell 5%+, near 52-week low, crossed the 200-day average, results in 3 days) — moved to its own file backend/holdings_events.py. | (this commit) | ✅ "please remove this" |
| 14 Dec 2026 | Dashboard Top Movers … menu now works | Owner: "there is three dots under three dots open charts, Run Scan, & Set Alert — is this three working? … Yes, fix and push". They were only placeholders. Now: Open chart → the stock on TradingView (new tab); Run a scan → Options Buying, Stocks (F&O) tab with the stock already filled in (a stock with no options says so); Set alert → My Watchlist with the stock filled in, cursor in the price box. SymbolPicker takes an `initial` value, Watchlist an `initialSymbol` (?add=), option scan page reads ?s=. Tested in the browser on a test copy. | (this commit) | ✅ "Yes, fix and push" |
| 14 Dec 2026 | Swing Scan moved to Analysis | Owner: "can you swift the Swing Scan (Stocks) in Analysis section … under scanner … just enough three Options Buying and Options Selling and Scoreboard". Menu only: Scanner = Options Buying, Options Selling, Scan Scorecard; Analysis = Option Chain, My Analysis, Swing Scan (Stocks). Page address /app/swing unchanged. | (this commit) | ✅ "Complete and Push it" |
| 14 Dec 2026 | Phone alerts, market bells, backup, Scan Scorecard, Swing Scan, open-trade watch, watchlist + holdings news | Owner: "ok go head sir and make very easy to understand and also very flexible look and report and simple to operate / Yes go with as recommended sir", plus mid-turn: bell sound at 9:45 AM (scan time), 3:00 PM (exit if a trade is open) and 12:45 PM (second scan, optional). (1) Phone alerts: Settings → Alerts & bells → Turn on alerts on this device (web push, no new package — webpush.py, VAPID key made once into vapid.json, sealed); each member picks which alerts come (bells, scans, results, reminders, swing trades, watchlist, holdings, account) and sees / removes devices; Send a test. iPhone: works from the Home Screen app (manifest added). Every new item in the bell list goes to the phone (push.py, max 5 at once, never twice). (2) Market bells: 9:45 and 3:00 on, 12:45 off by default; on / off and time per member; trading days only (weekends + NSE holidays skipped); the open app rings a chime and shows the bell for 90 s; phone alert too (bells.py, MarketBellRinger). (3) Backup (Admin, Settings → Backup): one-click .zip of all saved data (logins, journal, scans, watchlists, settings; caches and keys left out) + automatic backup every night 2:30 am, newest 14 kept, each downloadable (backup.py). (4) Scan Scorecard /app/scorecard: from the evening results already saved — trades, won / lost, hit rate, net ₹, average win / loss, current run; tables by scan (instrument × Buying / Selling), by time window, by call, by month, plus swing picks in %; period and instrument filters; plain verdicts (scorecard.py). (5) Swing Scan /app/swing: rule-based, no AI cost, made by itself after 3:50 pm on F&O stocks — Breakout (20-day high on 1.5× volume, above 50-day average, RSI 55–75) and Pullback (the old app's own Swing Pullback logic in swing_scan.py, triggered, buy side); buy above = high + 0.1%, stop, target 2 × risk; followed every evening (bought / target / stop / 15 days / never bought in 3 days); Admin Run now; Log this trade pre-fills a Swing journal trade sized by the member's risk % (swing_trades.py, daily_candles.py). (6) Open-trade watch at 12:30 and 3:35: open Swing / Positional / Delivery journal trades → alerts near stop, stop hit, target hit, up one full risk (move stop to entry), not moving 12+ days (trade_watch.py). (7) My Watchlist /app/watchlist: per member, alert at / below / above a price, near 200-day average, near 52-week low, fall X% in a day; checked every 5 min in market hours, alert once then Alert me again; holdings news after the close for shares the member holds — fell 5%+, near 52-week low, crossed the 200-day average, results in 3 days (watchlist.py). One background clock (jobs.py). New data files ignored in git. Tested on a test copy with sample data (scorecard, bell popup, swing + journal pre-fill, watchlist alert, alert settings, backup zip + member blocked, phone size; phone alert encryption + signature checked against a fake push service). | (this commit) | ✅ "Yes go with as recommended sir" |
| 14 Dec 2026 | Owner: "Go ahead and push it after completion" (Dhan for two members; Angel One dropped). A member can choose **Dhan** as their demat broker in Settings → Broker (Admin always stays on Zerodha). Dhan members: live prices, scans and option chain come from the Admin's daily Zerodha login (data only); their own holdings, funds, positions, orders and today's trades come from their own Dhan login (paste a 24-hour token from web.dhan.co, or save API key + secret for a one-click daily login via /dhan/callback; token auto-renewed near its end; stored encrypted). My Zerodha shows as "My Dhan" for them; Journal "Today's Dhan trades" imports and matches scans the same way; Dhan-style option names in uploaded tradebooks are read as options. A Dhan member can never see the Admin's account. Zerodha users unchanged. | dhan_client.py (new), kite_client.py, portfolio.py, journal_api.py, broker_import.py, main.py; useBroker (new), BrokerChoice + DhanConnect widgets (new), Settings, Rail, BottomTabBar, KiteGate, ConnectZerodhaBanner, MyZerodha + zerodha-* widget wording, JournalImport |
| 14 Dec 2026 | Owner: "Yes, build all three". (1) AI balance is now per person: a member sees only their own wallet (own key: they record their own recharges + warning level; company key: Admin gives a limit per member in Settings → AI → Members' own wallets; the scan stops when that limit is used up). Admin still sees the company balance. (2) The bell opens a real list (last 3 days): every scan done (who, which legs), evening win/loss results, scan-window reminders, low-balance and Zerodha-not-connected alerts; unread count clears when the list is closed. (3) Trade Journal keeps scan trades and own trades apart: filter Scan + own / Scan only / Own only, Overview card 'Scan trades vs My own trades', 'Why I took it' reason on own trades + Insights 'by reason', and Zerodha import auto-marks a trade as a Scan trade when the same index, strike and CE/PE was in a scan that day (member can switch it). | usage.py, notifications.py (new), journal.py, journal_api.py, main.py; AiBalanceCard, AiBalanceBanner, NotificationBell (new), useNotifications (new), Rail, TopBar, TradeJournal, JournalImport/Overview/Insights/Trades, TradeForm |
| 14 Dec 2026 | Dashboard — Today's scans: today's reports highlighted | Owner: mark the scans done today with a round, nicely highlighted circle. Today's boxes now have a soft yellow background and glow ring plus a black "Scanned today" pill with a pulsing yellow dot. Checked in the browser with sample scans. | (this commit) | ✅ "also marked with round circle highlight" |
| 14 Dec 2026 | Dashboard — Today's scans: old reports tagged | Owner: the card is called "Today's scans" but showed 11th/12th Dec reports as if they were today's. A report from an earlier day now has a yellow "Previous scan · 12 Dec" tag, is faded, has a dashed border and says "Not scanned today · last scan N days ago"; a tab never scanned says "Not scanned yet". Today's reports unchanged. Checked in the browser with sample scans. | (this commit) | ✅ "Push it after Complete" |
| 14 Dec 2026 | Dashboard — Market Session: expiry and next trading day removed | Owner: those two tiles are not very important and take space — removed. The server no longer looks up the expiry for this card. Holiday check stays (the badge says "Holiday" on an NSE holiday). | (this commit) | ✅ "push it after complete" |
| 14 Dec 2026 | Dashboard — Market Pulse fills its card | Owner: after the Market Session card grew, Market Pulse (same row, same height) left a big empty space with the bubbles squeezed at the bottom. The bubble area now fills the card's full height and the bubbles grow with the space (GlowBubbles `fit`, up to 1.7×, limited by width too); legend stays bottom-left. Checked in the browser at normal and 1600 px width. | (this commit) | ✅ "Push it after complete" |
| 14 Dec 2026 | Dashboard — Market Session card made useful | Owner: the card had no important information; asked for more, keeping the session clock and open/closed badge. Approved all six: (1) one-line trading-day timeline 9:15–3:40 with the scan windows 9:45–10:00 and 12:15–12:45 shaded, 2:30 no-new-entry and 3:30/3:40 marks, a white "now" dot and "Next: … in Xm"; (2) NIFTY today — price, change, open/high/low/prev close and where it sits in the day's range; (3) gap up/down at the open; (4) 15-minute opening range and whether NIFTY broke above/below or is inside; (5) next NIFTY expiry with days left ("Expiry today" highlighted); (6) next trading day + next NSE holiday (says so when next year's list is not added yet); when closed, the last finished session's O/H/L/C and change. New backend/session_info.py + GET /api/dashboard/session (calendar works without Zerodha; the rest needs it). Tested in the browser with a fake Kite (desktop + mobile). | (this commit) | ✅ "Yes, build all six" |
| 13 Dec 2026 | Screen wording — no private tool names | Owner: remove his own tool names and "owner" notes from everything people see. Part 2 now says momentum (Fast = RSI 9, Signal = its 3-EMA, Slow = its 21-WMA) instead of the indicator name and Red/Green/Blue; 200 EMA instead of the trend-tool line; short-term trend instead of the band indicator; weekly trend up/down instead of the verdict name; "Trend filter" instead of "Gate". Coming-soon pages no longer say "as the owner decides". Checked the built app: none of the names is left on screen (code comments unchanged). | (this commit) | ✅ "Push it after Completions" |
| 13 Dec 2026 | My Analysis — Part 2 entry scan (ON TRIAL) | Owner's H_M two-timeframe method on the Part 1 Strong list (6/6): Investing Monthly→Weekly, Swing Weekly→Daily, Short swing Daily→75 min (75-min built from 15-min Kite candles; not tested yet). Closed candles only. Higher H_M Red>Green>Blue: Blue ≤50 = STARTED → 33% qty; all three >50 = CONFIRMED → full. Lower entry = H_M turns back to R>G>B after a dip (R<G<B), gate open (close above KISS line OR HalfTrend green), within 5 candles of the turn: Pullback (CONFIRMED, dip stayed >50), Aggressive (CONFIRMED, turn <50), Small (STARTED). Statuses Entry / Get ready / Wait / Exit; trade plan stop = 2nd swing low (nearest if >35% away), 1:3 and 1:5, trail to newest higher swing low; exits tracked (stop, 1:5, higher H_M down, KISS weekly turns BEARISH), "slow trade" note only (a forced time exit lowered profit in the test). Checked against the owner's Tata Steel 2020 chart (17 Jul 2020 small daily entry, 6 Nov 2020 weekly/daily entries). Test (backtests/myanalysis_bt/part2_owner_bt.py, 2014–Oct 2026, Strong list, stop 2nd swing low, 1:5): M→W strict pullback +1.57R vs +1.26R without H_M timing, STARTED +2.01R; W→D strict pullback +1.20R vs +1.08R, aggressive +1.19R. Self-contained so it can be changed or removed after the trial — files listed at the top of backend/entry_scan.py. Tested in the browser with a fake Kite (desktop + mobile). | (this commit) | ✅ "GO Head and after Completion Please Push it" |
| 13 Dec 2026 | My Analysis — fix: price tag not showing on the live page | Owner (screenshots): no price tag; TCS said "not enough similar companies"; Strong count still 91. Cause: the live server kept the list it saved this morning (first version — no bank checks, no price tag) and reuses a saved list for up to 20 h, so the new page showed old figures. Fix: the saved list now carries a version (VERSION = 3); a list saved by older rules is rebuilt at once on the first visit, and a rule change is never recorded in "What changed" (it is not a change in the company). Until the rebuild finishes, a stock with no tag says "appears once the list is checked again". Tested by loading an old-style saved list: rebuilt to 106 Strong, TCS Discount, HDFC Bank Expensive, no false changes, no repeat rebuild. | (this commit) | ✅ owner: "if error please try fix" |
| 13 Dec 2026 | My Analysis — price tag (Discount / Fair / Expensive) | Owner: after learning fair value / discounted / expensive, keep the 6 checks as they are and add a price tag (not part of the grade); "Beats NIFTY" kept for Part 2. Rough fair value = EPS (12 months) × the industry's middle PE (TradingView industry with 5+ NIFTY 500 peers, else the NSE sector); price 20% or more below = Discount (margin of safety), 50% or more above = Expensive, in between = Fair price; loss-making / too few peers = no tag. Replaces "Costly now": badge on each stock, "Any price tag / Only Discount / Fair / Expensive" filter, "Sort: biggest discount", the working shown inside each stock (fair value, EPS × industry PE, peers, % gap), Excel columns Fair value, Price vs fair value %, Price tag. Live: 153 Discount, 192 Fair, 122 Expensive, 33 no tag; Strong: 39 Discount / 49 Fair / 18 Expensive. Tested in the browser. | (this commit) | ✅ "Yes do the price tag and push it" |
| 13 Dec 2026 | My Analysis — Watchlist / Avoid split by checks passed | Owner: show 5/6 and 4/6 separately in Watchlist, and 3/6, 2/6 … separately in Avoid, to understand clearly. The list now shows a heading per group ("5 of 6 checks pass · 165 stocks — only one check short, the closest to becoming a Strong company"; 4/6 134; Avoid 3/6 70, 2/6 20, 1/6 2, 0/6 3), with the chosen sort inside each group. Search, industry, Excel and TradingView list unchanged. Tested in the browser. | (this commit) | ✅ "Yes, push it" |
| 13 Dec 2026 | My Analysis Part 1 — 6 additions | Owner chose 1, 2, 3, 4, 6, 8 (not 5 results-soon or 7 own-average PE — left for later; 5 fits Part 2 entry timing better). (1) "Investable" is now shown as "Strong company" (grade key unchanged), with "Strong does not mean buy now". (2) My Zerodha holdings: new "Company check" column (Strong / Watch / Avoid / Not in NIFTY 500) and a note "x of y of your NIFTY 500 stocks are Strong", the ones that are not, and any that dropped out of Strong recently. (3) "What changed" card: every rebuild compares grades with the last build and keeps 120 days of moves (into / out of Strong listed with dates; a move caused only by a figure going missing is not recorded). (4) Banks and finance companies: return on assets above 1% instead of debt to equity, ROE above 12% instead of 15% (NPA is not in any free list, so not checked) — Strong count 91 → 106 (HDFC Bank, ICICI Bank, SBI, Bajaj Finance now Strong; Kotak Watch on ROE). (6) ★ My stars: each person stars stocks, kept on the server per user (analysis_stars.json), own tab. (8) Downloads of exactly the list on screen: TradingView list (copy, or .txt for Import list; BAJAJ-AUTO written BAJAJ_AUTO) and a styled Excel (GET /api/analysis/quality/export.xlsx). Tested: stars, tabs, Excel 200, What changed, My Zerodha column + note. | (this commit) | ✅ "after completion Please Push It" |
| 13 Dec 2026 | My Analysis — highlighted investor note | Owner: a highlighted note for everyone who invests using only this filter, drafted professionally from his words. Yellow note at the top of My Analysis: the Part 1 list is purely fundamental (which businesses are strong, not when to buy); using this filter alone suits only a holding period of 5 years or more; for swing / shorter-term, do thorough technical analysis and enter only with a pre-defined stop loss and target, with discipline; figures come from public sources and can be delayed — verify key numbers incl. promoter pledge. Tested in the browser. | (this commit) | ✅ "Yes, push it" |
| 13 Dec 2026 | My Analysis — Part 1 "Investable list" | Owner: two-step analysis — Part 1 keeps only good companies from the NIFTY 500 with the 6 checks of his "Stock Investing Rules" PDF, shown as a watchlist; Part 2 (H_M Combo, Garuda KISS Pro …) will scan only that list, rules to be settled later. New backend/quality_list.py + analysis_api.py (GET /api/analysis/quality, POST …/refresh): NSE NIFTY 500 list, company figures from TradingView's free screener in ONE request (yearly sales + profit history, D/E, ROE, cash from operations latest year + 12 months, market cap, PE), promoter holding from NSE's shareholding list; checks: sales & profit up in most of the last 5 years and higher than 5 years ago, D/E < 0.5 (not used for banks/finance), ROE > 15%, promoter > 50% and not falling (not used when there is no promoter group), cash from operations positive, market cap > ₹5,000 Cr; all 6 = Investable, 4–5 = Watchlist, 0–3 = Avoid; a missing figure counts as not passed; PE > 2× the industry's middle PE marked "Costly now". NSE's free pledge list is empty now, so pledge is not checked (page says so, links screener.in). Shared file quality_list.json, rebuilt at most once a day or by "Check again" (10-minute gap). Page /app/analysis/mine: two-step cards (Part 2 shown as coming), the 6 checks, list with Investable / Watchlist / Avoid / All tabs, search, industry, sort, hide costly, tap a stock for its 6 checks. Widgets analysis-steps + quality-list, hook useQualityList. Live run: 500 stocks in ~4 s → 91 / 314 / 95. Tested desktop + phone 375. | (this commit) | ✅ "Yes, push it" |
| 13 Dec 2026 | My Zerodha — "What will I have?" back to the first look | Owner: the earlier Future value (year tabs, careful / normal / good lines) was better; the new one repeated the Calculator. Now: year tabs 1–25 y + any length, add every month, yearly step-up, inflation; tiles Put in / Careful 8% / Normal 12% / Good 15% each with what it earned and today's-money value; 3-line chart + money put in; doubling-time note; year-by-year table with all three. Uses the same month-by-month maths as the other planner questions. | (this commit) | ✅ "Yes, push it" |
| 12 Dec 2026 | My Zerodha — planner trimmed to 4 questions | Owner: remove "Cost of a future goal" and "What return do I need". Both tabs and their code (incl. `rateFor` in lib/calc/goals.js) removed; the planner keeps: What will I have?, Monthly for a goal, When will I reach it?, How long will it last?. | (this commit) | ✅ "Yes, push it" |
| 12 Dec 2026 | My Zerodha — Money planner moved last | Owner: "Money planner section please place in bottom completely last". The planner now sits after Today's orders & positions, at the very end of the page. | (this commit) | ✅ "Yes, push it" |
| 12 Dec 2026 | My Zerodha — MF to the paisa + Money planner | Owner: MF value ₹2,16,247.34 vs Coin ₹2,16,222.95. Cause: AMFI's latest list carries weekend-dated NAVs for liquid funds; Coin uses the last working day's NAV. Now funds dated after the last working day read AMFI's date-wise file for that day; totals add before rounding; Day's P&L per fund (NAV that day − previous working day). Checked with the owner's 8 funds: ₹2,16,222.95 and day ₹780.93 (Coin 780.95). Future value became a Money planner with 6 questions — what will I have, monthly for a goal (incl. goal in today's money, step-up, one-amount option, by-years and by-return tables), when will I reach it, what return do I need, cost of a future goal, how long will it last — custom years/returns everywhere; maths in `lib/calc/goals.js`. | (this commit) | ✅ "Yes, push it" |
| 12 Dec 2026 | My Zerodha — mutual funds + SIPs | Owner: "mutual fund data is inaccurate, rest is accurate" and "there is no SIP but it is visible in analytics". Cause 1: Kite mf_holdings `last_price` is an older NAV (date blank) — e.g. HDFC Small Cap 157.902 vs AMFI 156.202, Kotak Mid Cap 167.727 vs 166.143 (11 Dec). Now the latest official NAV comes from AMFI's public NAVAll.txt (matched by ISIN, cached 2 h); the "exact" section shows Zerodha's NAV and AMFI's side by side. Cause 2: Zerodha also returns old cancelled / paused SIPs — analytics now count only ACTIVE SIPs with a next date ahead; the Monthly SIP tile becomes a Mutual funds tile when none run; every SIP Zerodha returns is listed with its status in the exact section. | (this commit) | ✅ "Yes, push it" |
| 12 Dec 2026 | My Zerodha — figures fixed | Owner: "analytics wrong, error more than 20%; first display all the data from the Zerodha fetch exactly, then your analytics". Cause: pledged shares (collateral_quantity) and MTF shares are NOT inside Kite's `quantity`, so ITC (all pledged + MTF) counted 0 and LIQUIDBEES 2 of 1,243; and "cash" used margins.net, which includes the margin from pledged holdings. Now shares = free + T1 + pledged + MTF, P&L = Zerodha's own `pnl`, today = day_change × shares, cash = live balance, net worth subtracts the MTF funding; ETFs / bonds (by ISIN) kept out of company-risk warnings. Checked against the owner's real Kite holdings summary: invested ₹16,20,161.48, value ₹18,69,586.18, P&L ₹2,49,424.70, today ₹8,610.75 — exact. New first section "Exactly as Zerodha gives it" (zerodha-raw): Zerodha's holdings, mutual funds, funds and positions field by field + the full reply, then "Garuda's analysis". | (this commit) | ✅ "Yes, push it" |
| 12 Dec 2026 | My Zerodha (new page) | Owner: a separate Zerodha dashboard, user-specific, with holdings, mutual funds, analytics, line charts, invested vs future value, plus my ideas. New menu item "My Zerodha" (/app/zerodha). backend/portfolio.py + GET /api/portfolio/summary and /trend read ONLY the signed-in user's own Kite login (no admin view); one encrypted line per user per day (portfolio_history.json) for the daily record. Page: summary tiles, "last 1 year vs Nifty 50" + daily record line chart, future value (8/12/15% + active SIPs, 1–20 years), money by kind / company size / sector, sortable holdings table (weight, P&L, 52-week high, 200-day average), mutual funds + SIPs, top gainers/losers, health check, today's positions and orders, PDF. 9 widgets (zerodha-*), one hook (usePortfolio), GrowthChart got optional zero/hint props. Tested with a sample account (local Kite token expired). | (this commit) | ✅ "Yes, push it" |
| 12 Dec 2026 | PDF file names | Owner: every downloaded PDF should carry a short name with date and time (his idea "Option Selling_Nifty50_121226_18:30"). Now: lib/pdf pdfFileName() = short parts + download date + time, e.g. "Option Selling_Nifty50_12Dec26_1830", "Option Buying_BankNifty_12Dec26_1830", "Option Chain_Sensex_Exp16Dec_12Dec26_1830", "Scan Reports_01Dec26-11Dec26_…"; every other PDF (journal, calculators, history) gets its title + date + time. "12Dec26" instead of "121226" so the day and month can't be mixed up; "1830" without ":" because Windows does not allow ":" in a file name. The page footer keeps the full title. | (this commit) | ✅ "Push it after completion" |
| 12 Dec 2026 | 24 Stock Screener (phase 1) | Universal Tickertape-style screener, all NSE stocks (owner: NSE only, phase it, fundamentals from official filings later, saved screens private + Share). Backend: screener_calc.py (RSI, MACD, Stochastic, Williams %R, ADX/DI, ATR, Bollinger, CCI, MFI, Supertrend, OBV, EMAs/SMAs, VWAP 20D, volatility, beta/alpha and relative strength vs Nifty, returns 1D–1Y, 52-week range, volume/turnover — checked equal to pandas-ta, and Supertrend to TradingView's rule on 200 stocks); screener_data.py (nightly 18:15 IST build for every NSE stock from Zerodha daily candles, one shared snapshot, NSE index lists for universe + sector, F&O flag; Admin 'Update now'); screener_api.py (meta with ranges + spread histograms, run with server sort + pages, Excel export, saved screens). Frontend: StockScreener widget (filter panel with range slider + histogram, Add Filters box with categories + search, columns follow filters + column picker, Screens menu, Save / Share, data stamp, phone filter sheet), useScreener hook, new RangeSlider in ui. Tested with a fake 600-stock build: filters, sort, save/reopen, share to user1, user cannot delete or build, Excel; desktop 1600, dark, phone 375. | e523c04 | ✅ "Yes, push it" |
| 12 Dec 2026 | Dark panels: clear up/down | Owner: thin green/red text on the dark panels is hard to read. New shared MoveChip (components/ui): solid green/red pill, white text, solid ▲/▼. Used on Option Chain spot, every scan report's Spot tile (was thin text), the Trade Journal curve hover box, and the Admin Team journal net P&L (▲ Profit / ▼ Loss). Tested with sample journal trades. | e7e4a41 | ✅ owner: "Please push after complete" |
| 12 Dec 2026 | Dashboard: Market Pulse colours | The top-right calendar icon was decoration only; it is now a palette button. Each person picks the colour of the Advances / Declines / India VIX bubbles (8 standard colours, all theme tokens, light + dark), or a one-click look (Classic, Market green/red, Calm), with Reset to default. Saved in that browser only (localStorage garuda.pulse.colours). Legend follows the choice. Tested desktop 1600, dark, phone 375. | b12cdc9 | ✅ owner: "go ahead as standard… push it" |
| 12 Dec 2026 | 16 Calculator + Panchang colours | Calculator page with two groups. Old maths moved unchanged into lib/calc (smart-invest.js copied whole; position, risk, lumpsum, SIP, SWP, EMI, Smart Trading, Ladder lifted out of the old Calculator.jsx). New: option payoff (max P/L, breakevens, green/red payoff chart, live chain premiums, Zerodha basket margin), charges (same server maths as the journal, net P/L, breakeven move), pivots (classic, Fibonacci, Camarilla, CPR, retracement; support green / resistance red), loss recovery table. Smart Invest enhanced: templates (Retirement, Child education, House, Wealth, Monthly income), foldable inputs, saved plans (calc_plans.py from origin/main, /api/calc/plans), 3 pins side by side, follow-the-money bar, plan vs bad-market chart, goal routes as cards, plain-words tax card. Saved plans also for Smart Trading and the Ladder; Ladder month bars. New /api/calc/lot, /prev-day, /margin (calc_api.py). Pocket calculator in the side bar + phone top bar. Panchang: light tints on timings, six summary tiles, tinted calendar/list/now cards. Tested desktop 1600 + phone 375 (all 13 calculators). | 9c0ca46 | ✅ "Yes, save and push" |
| 12 Dec 2026 | 14 Panchang (plan A–D) | Old maths moved unchanged (panchang.py from origin/main incl. date fix; NSE holiday list added to market_hours.py). New /api/panchang/month and /brief. Page: city picker (remembered), any date; Daily Panchang (Moon drawing, tithi/nakshatra/yoga/karana with end times, sunrise/sunset, Rahu Kaal/Yamaganda/Gulika/Abhijit/Brahma on a sunrise→sunset bar with the 9:15–3:30 market band and 'in market' tags); Calendar (moon per day, Amavasya/Purnima/Ekadashi/Trayodashi/Panchak marks, market-shut days dimmed, click a day); Panchak/Amavasya/Trayodashi year lists + running-now/next with countdown and market days; owner's Nifty study beside each (Panchak 42% vs 47% real, Trayodashi 41% maybe, Amavasya 52% no difference). Dashboard Panchang strip; scanner note while a period runs. Tested desktop 1600 + phone 375. | 3186e9f | ✅ "Yes, save and push" |
| 12 Dec 2026 | Menu + 8 Scan History | Menu: Smart Invest, Client Ledger (10 pages) and Manuals removed (Panchang kept — owner corrected). Scan History light Pro look: six tinted summary tiles (reports, trade calls, won, lost, hit ratio, net result), soft filter bar with Buying/Selling switch, rows grouped by day with the day's net, coloured edge per result, solid ▲ Won / ▼ Lost chips. Bug fixed: /api/history dropped the evening result, so the list never showed Won/Lost. Tested with sample scans (desktop + phone 375). | 83bf33a | ✅ "Yes, save and push" |
| 12 Dec 2026 | 15 Trade Journal | Owner: "all 1 to 7, admin team view, 2% risk, F&O equity and swing trades too … prepare like pro". New store journal_pro.db (old journal.db copied once, read-only) with multi-leg trades; charges.py (Zerodha rates, auto, can be typed instead); risk from the stop or typed, R-multiple, capital + risk % per member with over-limit flag; emotion + 9 mistake tags → what each mistake cost; stats: profit factor, expectancy, drawdown, streaks, R, hold time, equity curve, daily P&L calendar, month / weekday / entry hour / strategy / instrument / style / scan-followed; Zerodha today + tradebook file import with a review screen (closes open trades FIFO); Excel; monthly PDF (overview + insights + register). Page /app/journal: Overview / Trades / Insights / Team (Admin: every member, open one read-only). "Log this trade" on saved option reports pre-fills legs, stop, target and links the scan's evening result. Tested on a test copy with sample trades (scan log, half close, import, team, PDF layout, Excel, phone 375). | 15da5f6 | ✅ "Yes, save and push" |
| 12 Dec 2026 | 11 Option Chain + six | Owner: "add all six along with spot color fix". (1) Futures: near-month price, premium/discount, OI change, build-up. (2) OI & PCR through the day: new oi_trail.py records totals on every view + a 3-minute poller in market hours (3 indices + any contract viewed today), 7-day files. (3) Wall shift vs yesterday (biggest call/put wall from yesterday's OI). (4) Premium cheap/fair/costly: ATM IV ÷ real 20-day movement, + India VIX place in its 1-yr range for indices. (5) Conviction scorecard: PCR level, PCR since morning, today's OI flow (needs a clear 10% gap), futures, wall shift, price vs max pain → verdict when one side leads by 2+ (IV shown separately as it says cheap/costly, not up/down). (6) Most traded strikes. Spot change now a bright ▲/▼ chip; hero notes brighter. Tested on a pretend-Zerodha copy (Nifty with a made-up morning trail, Sensex, Reliance; phone 375). | b310d91 | ✅ "add all six … and push" |
| 11 Dec 2026 | 11 Analysis — Option Chain | Owner approved A–D, no E, all F&O stocks, whole team. option_chain.py (old maths: yesterday's OI once a day, Black-Scholes IV, build-up LB/SB/SC/LU, max pain, plain-English readouts) + Sensex; /api/option-chain(+/underlyings). Page /app/analysis/option-chain: index buttons + any F&O stock + expiry; A picture (spot, VIX, PCR, max pain, ATM straddle + expected range, ATM IV, total OI) with verdict; D top-3 call walls at/above price (red) and put walls at/below price (green), distance and stronger/weaker today; C build-up counts, readouts, biggest OI changes; B chain with OI bars, walls coloured, ITM shaded, spot line, build-up tags; refresh every minute; A4 PDF. Tested on a pretend-Zerodha copy (Nifty, Sensex, Reliance, 2nd expiry, PDF, phone 375). | 23e06e4 | ✅ "complete and push" |
| 11 Dec 2026 | Menu + 2 Dashboard | Menu: removed Options Lab, ETF Se Sthir Bhavishya, BTST/STBT, Akhilesh Scan, Walk in Knowledge Garden; Analysis = Option Chain + My Analysis only (both to be discussed). Dashboard: Today's scans (team's latest per Buying/Selling tab, SELL red/BUY green strikes, evening result) + Scan results this month (hit ratio, won/lost, net P&L, whole team; Admin link to Analysis); /api/dashboard/scans; made-up Desk switcher, sample data file and sample Panchang tiles removed; evening checker retries waiting results for 7 days. | 3bbfca6 | ✅ "Yes, save and push" |
| 11 Dec 2026 | 6+ Scanner Part C + colours | Evening result checker (scan_results.py): every weekday 15:45 IST by itself (+ Admin "Check results now"), replays each trade on REAL Zerodha 5-min option prices — entry = report's price from first full candle after scan; exit = stop / target / spot invalidation / time exit, stop counted if both in one candle; single leg on high/low, spreads/straddles/iron fly on whole-position close; P&L before charges; NO TRADE records the later spot move; after-hours scans = not checkable. Results on each report, Scan History, Scan Analysis (won/lost, hit ratio, net P&L), Excel ledger + Summary, and a Pro Results report PDF (like the Nov 2026 ledger). Report colours (owner): SELL red / BUY green chips, strikes in text and OI chart; highest probability highlighted; highest call OI red (resistance), highest put OI green (support); filters pass green / fail red; stop loss red, target green. | dcd5a06 | ✅ "go ahead and push it" (earlier report kept on hold: tag report-before-colours) |
| 11 Dec 2026 | 6+ Scanner Part B | Admin Scan Analysis (Scan History → button, /app/history/analysis): month or custom From–To, Buying/Selling, instrument, team member → counts by instrument/decision + list; ALL reports in one designed PDF (cover + index, each report on its own page, full written analysis optional); Excel ledger (one row per scan with every figure + Summary sheet). Admin only (server 403 for others). openpyxl added to requirements. | 780baa9 | ✅ "Yes, save and push" |
| 11 Dec 2026 | 6+ Scanner Part A | Pro report layout for every option scan (header, decision, trade ticket with ₹ risk/reward, A–F filter scorecard, OI-by-strike chart with straddle range, gap meter, calculations, risk, full analysis) + designed A4 PDF; numbers copied from the report by a cheap model (claude-haiku-5-5), prompt untouched. Each tab keeps the TEAM's latest report until the next scan (one run at a time per tab). Scan History for the whole team (month, Buying/Selling, instrument, member, decision, search; Open + PDF for all; delete Admin only). | 48d1d6a | ✅ "Yes, save and push" |
| 11 Dec 2026 | 6 Scanner | Scanner = Options Buying (Intraday) + Options Selling (Intraday), 4 tabs each (Nifty50, BankNifty, Sensex, Stocks F&O). Buying = old Nifty50 intraday buying prompt word for word (name swapped); selling = its hedged mirror. Decision card + full report + PDF + Scan History + today's last scan; timing hint from the owner's routine. Cycles 3–5 dropped from Scanner. | 384fd57 | ✅ "Yes, save and push" |
| 11 Dec 2026 | 10 Markets II | FII / DII: market view per group (FII, DII, Pro, Retail & HNI — NSE has no separate HNI), cash buy/sell/net with own daily record, full F&O split (open positions + day's trading, change vs previous day), 20-day buy-share trend. Result Calendar: grouped Today/Tomorrow/This week/Next week/Later, F&O + lot, industry, dividend, other meetings switch, live price (Zerodha), company panel with result-day moves (Zerodha), last quarters only when NSE's figures are recent (NSE's feed stops at Dec 2024 → note + NSE link), past result dates. New backend: fii_flows.py, results_cal.py. | a1ab1c1 | ✅ "Yes, save and push" |
| 11 Dec 2026 | 1+ | Zerodha login opens in a new tab and the Garuda tab turns connected by itself; paste box takes the whole Zerodha address; Redirect URL shown with Copy. Dashboard on LIVE Zerodha data (old logic: indices + NIFTY IT, Nifty 500 breadth, Nifty 100 movers, PCR); live area locked and a Connect Zerodha banner on every page until connected | Live dashboard commit | ✅ "Yes, save and push" |
| 11 Dec 2026 | 1 | Settings: Zerodha one-click login, AI key + team balance with ₹300 warning, My account password, Team table with online dot | Settings commit | ✅ "Looks good, save it" |
| 11 Dec 2026 | 0 | Foundation: 11 core backend modules (unchanged), Kite/setup/symbols/last-scan endpoints, shared hooks, SetupBanner, KiteGate, TvLink/TvWatchlist, PdfButton, SymbolPicker, full 50-page menu with sub-menus | Cycle 0 commit | ✅ "All good, close it" |
| 11 Dec 2026 | — | UI foundation, Be.run look, rules, this plan | `b2625f4` + this commit | ✅ design final |

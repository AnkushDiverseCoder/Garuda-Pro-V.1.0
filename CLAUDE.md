# Garuda Pro — mandatory rules for every update

These are the owner's rules. **Every change must follow them; no exceptions.**

## 1. Independent, modular, reusable
- **Every component is independent.** It never imports another widget or page. It works the same wherever it is placed.
- **Every component is reusable.** It takes props for anything that can vary (title, data, tone, size, actions) and hard-codes nothing page-specific.
- **Pages are independent of each other.** A page never imports another page. Deleting or editing one page must not break another.
- **Same job, same logic.** Pages that do the same kind of job (for example every scanner page) use ONE shared template and ONE shared logic hook. Each page differs only by a small **config object**. Fix the logic once and every page gets it.
- The aim: the website can be edited piece by piece, as needed.

## 2. Where things live (`frontend/src`)
| Folder | What goes in it | May import |
|---|---|---|
| `components/ui/` | Design-system primitives: buttons, cards, table, calendar… No data, no API, no app logic. | other `ui` files, `lib/utils` |
| `components/common/` | Small app-level building blocks shared by many pages (setup banner, Kite gate, PDF / TradingView buttons, symbol picker…) | `ui`, `lib`, `hooks` |
| `hooks/` | Shared **logic and data** hooks (`useRequest`, `useKiteStatus`, `useIndices`, later `useScan`…). This is the ONE place a piece of logic lives. | `lib` (incl. `lib/api`), `data` (dummy until a cycle goes live) |
| `widgets/<name>/` | One self-contained dashboard/page block per folder. It gets its data from a hook, never from another widget. Exported from `widgets/index.js`. | `ui`, `common`, `hooks`, `lib` |
| `templates/` | Shared page templates (for example the future `ScannerPage`), driven by a config. | `ui`, `common`, `widgets`, `hooks` |
| `pages/` | **Thin.** Pages only arrange widgets/templates and pass config. | everything above, **never another page** |
| `layout/` | App frame pieces: rail, top bar, bottom tab bar, account menu. Each is its own file. | `ui`, `common`, `hooks` |
| `lib/` | Pure helpers (formatting, market hours, API request layer). | nothing app-specific |

**Data flows one way:** `data/` or API → `hooks/` → `widgets/` → `pages/`. Swapping dummy data for live data changes only the hook.

## 3. Full width, always
- The UI uses the **full screen width** at every size. Never put a fixed `max-w-[…]` cap on the app frame, pages or page grids.
- Spacing grows with the screen instead: `px-4 sm:px-6 lg:px-8 2xl:px-10`, and gaps `gap-4 lg:gap-5 2xl:gap-6`.
- Grids add columns on wide screens (`xl:` / `2xl:` / `min-[1800px]:`) rather than leaving empty side space.
- Only reading text (one paragraph or a form) may have a max width.

## 4. Design
- Look = Be.run (`docs/design-inspiration/05-berun-dashboard.png`). Colours are CSS variables in `src/index.css` (light + `.dark`); use the tokens, never raw hex in pages.
- Green and red are only for market up / down — and, by the owner (11 Dec 2026), in option reports for: SELL (red) / BUY (green), resistance (red) / support (green), filter fail / pass, stop loss / target, loss / profit.

## 5. Deployment (do not change without the owner)
The root `Dockerfile`, `.dockerignore`, port (`$PORT`/8000), `/data` volume, env-variable names and the `users.json` format stay identical to Garuda Investment. The owner replicates the old Dokploy container and only swaps the GitHub URL. Never commit a `.env`.

## 6. Process
- Business logic moves from the old app **one cycle at a time**, exactly as written in [`docs/MIGRATION-PLAN.md`](docs/MIGRATION-PLAN.md). Follow its 7 steps and checklists. After every cycle, stop and ask the owner before the next one, and update the tracker and the cycle log.
- Discussion first: when the owner asks a question or says "confirm first", change nothing until they say go ahead.
- No business logic moves over unless the owner asks for it.
- Commits end with a `Co-Authored-By: Claude` line. Push only with the owner's OK.

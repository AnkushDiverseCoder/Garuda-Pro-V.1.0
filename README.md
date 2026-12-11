# Garuda Pro (v1.0)

A clean rebuild of the **Garuda Investment** team trading platform.

**Phase 1, branch `ui-foundation`:** design only. No business logic yet; each feature moves over later, one at a time, as the owner says.

| Piece | Where | Notes |
|---|---|---|
| UI kit (shadcn-style) | `frontend/src/components/ui/` | Tailwind v3, Radix, `cva`. Import everything from `@/components/ui`. |
| UI kit preview | `/ui` (no login) or Account menu → **UI kit** | Every component, light and dark |
| Dashboard | `frontend/src/pages/Dashboard.jsx` | **Dummy data** (`src/data/dummy.js`), badged on screen |
| Login skeleton | `pages/Login.jsx`, `auth/AuthContext.jsx`, `lib/api.js`, `backend/auth.py`, `backend/main.py` | Ported from the old app: same token, same `users.json` format |
| Design inspiration | `docs/design-inspiration/05-berun-dashboard.png` | **Current look (v2)**. The first Inference-Box look is kept in `v1-inference-box/` for reference. |

## Look (v2, from the Be.run inspiration)
- **Layout:** a warm cream page inside a rounded frame, with white rounded cards.
- **Accent colours:** butter yellow (`primary`) and coral; black pills; one taupe "sand" card and one charcoal dark card.
- **Navigation:** a left icon rail where the active item is a black circle with a yellow icon. Phones get a bottom tab bar instead.
- **Building blocks:** glow bubbles, ring gauge, segmented progress, the dotted slider, and the dark calendar.
- **Font:** Manrope.
- **Market up/down:** green and red are kept only for these.
- **Changing colours:** every colour is a CSS variable in `frontend/src/index.css` (light + `.dark`).

## Stack (same as Garuda Investment)
- Frontend: React 18, Vite 5, react-router 6, lucide-react, **plus** Tailwind CSS v3 and Radix UI
- Backend: Python 3.12, FastAPI, uvicorn

## Deployment: identical to the old app
The `Dockerfile`, `.dockerignore`, port and folder layout are copied unchanged, so the Dokploy service can be replicated and pointed at this repo.

- **Build:** root `Dockerfile`, build context = repo root. Node 20 builds `frontend/dist`, then Python serves it plus `/api`.
- **Port:** `$PORT`, default **8000**.
- **Volume:** `/data` (`GARUDA_DATA_DIR=/data`), which holds `users.json`.
- **Env names are unchanged:** `AUTH_SECRET`, `GARUDA_ADMIN_PW`, `GARUDA_USER_PW`, `GARUDA_DATA_DIR`, `FRONTEND_DIST`, `GARUDA_DOCS`, `FRONTEND_ORIGIN`, `KITE_API_KEY`, `KITE_API_SECRET`, `KITE_ACCESS_TOKEN`, `ANTHROPIC_API_KEY` and `OWN_TOKEN_FILE`. The Kite and Anthropic values are read but not used yet.
- **Logins:** if the new container mounts the **same** `/data` as the old one, every existing login keeps working. On an **empty** `/data`, it creates `admin` and `user1`…`user5` from `GARUDA_ADMIN_PW` / `GARUDA_USER_PW`.

## Run locally
```powershell
cd backend; pip install -r requirements.txt; python -m uvicorn main:app --port 8000 --reload
```
```powershell
cd frontend; npm install --legacy-peer-deps; npm run dev
```
Open http://localhost:5200. Local demo logins: `admin` / `garuda@admin`, `user1` / `garuda@123`.

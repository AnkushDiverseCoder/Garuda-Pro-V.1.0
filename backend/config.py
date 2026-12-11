"""
config.py — Garuda Pro backend
------------------------------
Same environment variable names as the old Garuda Investment app, so the
Dokploy container can be replicated as-is: only the GitHub URL changes.

Business logic moves over cycle by cycle (docs/MIGRATION-PLAN.md). From
Cycle 0 the Kite / Anthropic values are used by the shared core modules.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()  # read the .env file sitting next to this file (local dev only)

# ---- Zerodha Kite + Anthropic (same names as the old app) ----
KITE_API_KEY = os.getenv("KITE_API_KEY", "")
KITE_API_SECRET = os.getenv("KITE_API_SECRET", "")
KITE_ACCESS_TOKEN = os.getenv("KITE_ACCESS_TOKEN", "")
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")

# Frontend origin allowed to call this backend (Vite dev server).
FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5200")

# ---- Login security (set strong values via env in production) ----
_DEV_SECRET = "garuda-dev-secret-change-in-production"
AUTH_SECRET_FROM_ENV = bool(os.getenv("AUTH_SECRET"))
AUTH_SECRET = os.getenv("AUTH_SECRET", "")   # resolved below, once DATA_DIR is known

# /docs, /redoc and /openapi.json stay OFF unless GARUDA_DOCS=1 (no free map of the API).
DOCS_OPEN = os.getenv("GARUDA_DOCS", "") == "1"
ADMIN_PW = os.getenv("GARUDA_ADMIN_PW", "garuda@admin")   # local dev default
USER_PW = os.getenv("GARUDA_USER_PW", "garuda@123")       # local dev default

# True only when GARUDA_ADMIN_PW was really set — the admin recovery flow needs it,
# because the dev default is public and must never work as a recovery key.
ADMIN_PW_FROM_ENV = bool(os.getenv("GARUDA_ADMIN_PW"))

# Where the built frontend lives (served by the backend in production).
FRONTEND_DIST = os.getenv("FRONTEND_DIST", str(Path(__file__).resolve().parents[1] / "frontend" / "dist"))

# ---- Persistent data directory ----
# Production (Dockerfile) sets GARUDA_DATA_DIR=/data, a Docker VOLUME, so logins
# survive every redeploy. Locally it defaults to this backend folder.
DATA_DIR = Path(os.getenv("GARUDA_DATA_DIR", str(Path(__file__).resolve().parent)))
try:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
except Exception:
    pass


def data_path(filename: str) -> str:
    """Absolute path for a data file inside the persistent data directory."""
    return str(DATA_DIR / filename)


# Garuda Pro: if AUTH_SECRET is not set, do NOT fall back to the public dev
# value (anyone could forge a login with it). Make a long random secret once and
# keep it in the data folder, readable by the server only.
LEGACY_SECRETS = [_DEV_SECRET]     # still accepted for READING old encrypted keys
if not AUTH_SECRET:
    _sf = DATA_DIR / ".auth_secret"
    try:
        if _sf.exists():
            AUTH_SECRET = _sf.read_text(encoding="utf-8").strip()
        if not AUTH_SECRET:
            import secrets as _secrets
            AUTH_SECRET = _secrets.token_urlsafe(48)
            _sf.write_text(AUTH_SECRET, encoding="utf-8")
            try:
                os.chmod(_sf, 0o600)
            except OSError:
                pass
    except Exception:
        AUTH_SECRET = AUTH_SECRET or _DEV_SECRET


# Garuda's own daily Kite token file (same env name + default as the old app;
# Kite connection itself moves over in a later phase).
OWN_TOKEN_FILE = os.getenv("OWN_TOKEN_FILE", data_path(".access_token"))
# Admin-only local convenience (same as the old app): reuse today's Kite token
# from the breakout-scanner / Vega Terminal apps when they sit next to this repo.
_DATA_ROOT = Path(__file__).resolve().parents[2]  # ...\Downloads\data
BREAKOUT_TOKEN_FILE = os.getenv(
    "BREAKOUT_TOKEN_FILE",
    str(_DATA_ROOT / "breakout-scanner" / "backend" / ".access_token"),
)
VEGA_TOKEN_FILE = os.getenv(
    "VEGA_TOKEN_FILE",
    str(_DATA_ROOT / "vega-terminal" / ".access_token"),
)

"""
config.py — Garuda Pro backend
------------------------------
Same environment variable names as the old Garuda Investment app, so the
Dokploy container can be replicated as-is: only the GitHub URL changes.

Phase 1 is design + login skeleton only. The Kite / Anthropic values are read
here (so an existing Dokploy env keeps working) but nothing uses them yet —
that business logic moves over later, step by step, as the owner says.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()  # read the .env file sitting next to this file (local dev only)

# ---- Kept for later phases (read, not used yet) ----
KITE_API_KEY = os.getenv("KITE_API_KEY", "")
KITE_API_SECRET = os.getenv("KITE_API_SECRET", "")
KITE_ACCESS_TOKEN = os.getenv("KITE_ACCESS_TOKEN", "")
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")

# Frontend origin allowed to call this backend (Vite dev server).
FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5200")

# ---- Login security (set strong values via env in production) ----
AUTH_SECRET = os.getenv("AUTH_SECRET", "garuda-dev-secret-change-in-production")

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


# Garuda's own daily Kite token file (same env name + default as the old app;
# Kite connection itself moves over in a later phase).
OWN_TOKEN_FILE = os.getenv("OWN_TOKEN_FILE", data_path(".access_token"))

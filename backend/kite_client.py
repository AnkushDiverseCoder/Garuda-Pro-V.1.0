"""
kite_client.py — Garuda Investment
----------------------------------
One shared KiteConnect object + helpers to log in and check the connection.
Token resolution reuses your other apps' daily login so you only log in once.
"""

import json
import time
import datetime
import contextvars
from pathlib import Path

from kiteconnect import KiteConnect
import config
import secure_store as ss

# ---- who is making the current request (shared with ai_scan / usage) ----
from ctx import set_current_user, current_user  # noqa: F401  (re-exported)


# ---- per-user connection settings: mode + own API key + today's token ----
_UFILE = Path(config.data_path("user_kite.json"))
# Garuda Pro: these are encrypted on disk (secure_store.py)
_SECRET_FIELDS = ("api_secret", "access_token")
_IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))


# Garuda Pro: one safe store (lock + never "empty" on a bad read + .bak)
_STORE = ss.SecureRows(_UFILE, _SECRET_FIELDS)


def _load_users() -> dict:
    return _STORE.read()


def _save_users(d: dict) -> None:
    _STORE.write(d)


def _locked(fn):
    def wrap(*a, **k):
        with _STORE.lock:
            return fn(*a, **k)
    wrap.__name__, wrap.__doc__ = fn.__name__, fn.__doc__
    return wrap


ss.migrate_json(_UFILE, _SECRET_FIELDS)


def shared_allowed(uid: str) -> bool:
    """May this user use Garuda's SHARED Kite key? Admin-controlled, default YES.
    The admin is always allowed."""
    if uid == "admin":
        return True
    d = _load_users().get(uid) or {}
    return d.get("shared_allowed", True)


@_locked
def set_shared_allowed(uid: str, allowed: bool) -> dict:
    """Admin toggles whether this user may use the shared Kite key."""
    d = _load_users()
    row = d.get(uid, {})
    row["shared_allowed"] = bool(allowed)
    d[uid] = row
    _save_users(d)
    _sessions.pop(uid, None)          # drop any live session using the shared key
    return {"user_id": uid, "shared_allowed": bool(allowed)}


def get_settings(uid: str) -> dict:
    """What the Settings screen shows (never returns the secret)."""
    d = _load_users().get(uid) or {}
    return {"mode": d.get("mode", "shared"), "api_key": d.get("api_key", ""),
            "has_secret": bool(d.get("api_secret")),
            "shared_allowed": shared_allowed(uid),
            "connected_on": d.get("date", ""), "kite_user": d.get("kite_user", ""),
            "connected_at": d.get("connected_at", "") if d.get("date") == datetime.date.today().isoformat() else ""}


@_locked
def set_settings(uid: str, mode: str, api_key: str = "", api_secret: str = "") -> dict:
    d = _load_users()
    row = d.get(uid, {})
    row["mode"] = "own" if mode == "own" else "shared"
    if row["mode"] == "own":
        if api_key:
            row["api_key"] = api_key.strip()
        if api_secret:
            row["api_secret"] = api_secret.strip()
    row.pop("access_token", None)      # switching modes invalidates the token
    row.pop("date", None)
    d[uid] = row
    _save_users(d)
    _sessions.pop(uid, None)
    return get_settings(uid)


def _creds(uid: str):
    """(api_key, api_secret) — the user's own app, or Garuda's shared app.
    The shared app is only handed out if the Admin allows it for this user."""
    row = _load_users().get(uid) or {}
    if row.get("mode") == "own" and row.get("api_key"):
        return row["api_key"], row.get("api_secret", "")
    if shared_allowed(uid):
        return config.KITE_API_KEY, config.KITE_API_SECRET
    return "", ""          # shared not allowed + no own key → user must add their own


def _read_token_file(path_str: str) -> str:
    """Return the access token from a {date, access_token} file if it's today's."""
    try:
        data = json.loads(Path(path_str).read_text())
        if data.get("date") == datetime.date.today().isoformat():
            return ss.unseal(data.get("access_token", ""))
    except Exception:
        pass
    return ""


def _stored_token(uid: str):
    """Today's token for this user + a human label for where it came from."""
    row = _load_users().get(uid) or {}
    if row.get("access_token") and row.get("date") == datetime.date.today().isoformat():
        return row["access_token"], "your own Kite login"
    # local convenience ONLY for the admin — users must connect their own
    if uid == "admin":
        if config.KITE_ACCESS_TOKEN:
            return config.KITE_ACCESS_TOKEN, "the .env file"
        for label, p in (("Garuda's own login", config.OWN_TOKEN_FILE),
                         ("breakout-scanner", config.BREAKOUT_TOKEN_FILE),
                         ("Vega Terminal", config.VEGA_TOKEN_FILE)):
            tok = _read_token_file(p)
            if tok:
                return tok, label
    return "", ""


# one live KiteConnect session per user
_sessions: dict = {}


def data_uid(uid=None) -> str:
    """Whose Zerodha login feeds this user's LIVE MARKET DATA. A Dhan member
    (owner, 14 Dec 2026) borrows the Admin's daily login for prices only —
    their own account always comes from Dhan (dhan_client.account)."""
    uid = uid or current_user()
    try:
        import dhan_client
        if dhan_client.broker_of(uid) == "dhan":
            return "admin"
    except Exception:
        pass
    return uid


def _session(uid=None, data: bool = True) -> dict:
    uid = uid or current_user()
    if data:
        uid = data_uid(uid)
    api_key, _ = _creds(uid)
    s = _sessions.get(uid)
    if not s or s.get("api_key") != api_key:
        s = {"kite": KiteConnect(api_key=api_key), "api_key": api_key,
             "token": "", "source": "", "ok": False, "user": None, "ts": 0.0}
        _sessions[uid] = s
    tok, src = _stored_token(uid)
    if tok and tok != s["token"]:
        s.update(token=tok, source=src, ts=0.0)
        try:
            s["kite"].set_access_token(tok)
        except Exception:
            pass
    return s


def get_kite(uid=None) -> KiteConnect:
    return _session(uid)["kite"]


@_locked
def save_token(tok: str, uid=None) -> None:
    uid = uid or current_user()
    d = _load_users()
    row = d.get(uid, {})
    row.update(access_token=tok, date=datetime.date.today().isoformat(),
               # Garuda Pro: the time of the login, for "Connected since 9:02 AM"
               connected_at=datetime.datetime.now(_IST).replace(tzinfo=None).isoformat(timespec="minutes"))
    d[uid] = row
    _save_users(d)
    _sessions.pop(uid, None)
    if uid == "admin":   # keep the local file in step for the owner's other tools
        try:
            ss.write_text_atomic(config.OWN_TOKEN_FILE, json.dumps(
                {"date": datetime.date.today().isoformat(), "access_token": ss.seal(tok)}))
        except Exception:
            pass


def login_url(uid=None) -> str:
    """The Kite login URL this user opens to authorise for the day."""
    return _session(uid, data=False)["kite"].login_url()


def connect_with_request_token(request_token: str, uid=None) -> dict:
    """Exchange a request_token for this user's access token and save it."""
    uid = uid or current_user()
    _, api_secret = _creds(uid)
    if not api_secret:
        return {"connected": False, "user": None,
                "error": "API secret is missing — add it in Settings (or switch to Garuda's app)."}
    data = _session(uid, data=False)["kite"].generate_session(request_token, api_secret=api_secret)
    save_token(data["access_token"], uid)
    st = is_connected(force=True, uid=uid)
    if st.get("user"):
        with _STORE.lock:
            d = _load_users(); row = d.get(uid, {}); row["kite_user"] = st["user"]
            d[uid] = row; _save_users(d)
    return st


def is_connected(force: bool = False, uid=None) -> dict:
    """Return {connected, user, source} for this user (30s cache)."""
    uid = uid or current_user()
    team = data_uid(uid) != uid
    s = _session(uid)
    now = time.time()

    def out():
        if team:   # a Dhan member: say whose data it is, never the Admin's name
            return {"connected": s["ok"], "user": "Team live data", "source": "the team's Zerodha (Admin)", "team": True}
        return {"connected": s["ok"], "user": s["user"], "source": s["source"]}
    if not force and now - s["ts"] < 30:
        return out()
    if not s["token"]:
        s.update(ok=False, user=None, ts=now)
        return out()
    try:
        profile = s["kite"].profile()   # real call — raises if token invalid/expired
        s.update(ok=True, user=profile.get("user_name"), ts=now)
    except Exception:
        s.update(ok=False, user=None, ts=now)
    return out()


# ---- A tiny bit of real data, to prove the live feed once connected ----
_INDEX_SYMBOLS = {
    "NIFTY 50": "NSE:NIFTY 50",
    "BANK NIFTY": "NSE:NIFTY BANK",
    "FIN NIFTY": "NSE:NIFTY FIN SERVICE",
    "NIFTY MIDCAP": "NSE:NIFTY MIDCAP 100",
    "SENSEX": "BSE:SENSEX",
    "NIFTY IT": "NSE:NIFTY IT",
    "INDIA VIX": "NSE:INDIA VIX",
}


# Kite refuses a quote() call carrying too many instruments in one request.
# A sector is 8-12 names and the Nifty 100 fits comfortably, but market breadth
# now reads the Nifty 500 — which is over the limit, and the old single call
# would have failed for ALL of them and shown "Breadth unavailable" forever.
_QUOTE_BATCH = 200


def sector_heatmap(symbols: list[str]) -> list[dict]:
    """Live LTP + day change % for a list of NSE symbols.

    Used by the Heat Map (one sector) and by market breadth (the Nifty 500), so
    it batches. A batch that fails is skipped rather than losing the whole
    scan — every caller reports how many stocks actually answered, so a partial
    read is still an honest one.
    """
    if not is_connected().get("connected") or not symbols:
        return []
    keyed = {s: f"NSE:{s}" for s in symbols}
    keys = list(keyed.values())
    q: dict = {}
    for i in range(0, len(keys), _QUOTE_BATCH):
        try:
            q.update(get_kite().quote(keys[i:i + _QUOTE_BATCH]) or {})
        except Exception:
            continue
    if not q:
        return []
    out = []
    for sym, key in keyed.items():
        d = q.get(key) or {}
        ltp = d.get("last_price")
        prev = (d.get("ohlc") or {}).get("close")
        if ltp is None or prev in (None, 0):
            continue
        out.append({
            "sym": sym, "ltp": round(ltp, 2),
            "pct": round((ltp - prev) / prev * 100, 2),
        })
    # biggest movers first
    out.sort(key=lambda r: r["pct"], reverse=True)
    return out


def index_quotes() -> list[dict]:
    """Live LTP + day change for the headline indices (empty if not connected)."""
    if not is_connected().get("connected"):
        return []
    try:
        q = get_kite().quote(list(_INDEX_SYMBOLS.values()))
    except Exception:
        return []
    out = []
    for name, sym in _INDEX_SYMBOLS.items():
        d = q.get(sym) or {}
        ltp = d.get("last_price")
        prev = (d.get("ohlc") or {}).get("close")
        if ltp is None or prev in (None, 0):
            continue
        ch = ltp - prev
        out.append({
            "nm": name, "px": round(ltp, 2), "ch": round(ch, 2),
            "pct": round(ch / prev * 100, 2),
        })
    return out


# ---- Instrument-token lookup (needed for historical data) ----
_token_map: dict[str, int] = {}


_equity_symbols: list[str] = []

import re as _re
# NSE's "EQ" list also contains bonds/NCDs/SGBs. These patterns drop that junk
# while keeping real stocks (incl. 3MINDIA, 5PAISA, 360ONE, BAJAJ-AUTO, M&M).
_JUNK = _re.compile(r"[A-Z]\d{2,}")  # bond maturities like IRFC35, GS27


def _is_real_stock(sym: str) -> bool:
    if sym.startswith("0") or sym.startswith("SGB"):
        return False
    if "-" in sym and any(ch.isdigit() for ch in sym.split("-")[-1]):
        return False  # bond series suffix like -N0, -Z1
    if _JUNK.search(sym):
        return False
    return True


_bse_symbols: set[str] = set()


def _build_token_map() -> None:
    """Map every NSE tradingsymbol AND index name to its instrument token.
    BSE is merged in afterwards for what NSE doesn't have (e.g. SENSEX)."""
    global _token_map, _equity_symbols, _bse_symbols
    try:
        rows = get_kite().instruments("NSE")
    except Exception:
        return
    _token_map = {row["tradingsymbol"]: row["instrument_token"] for row in rows}
    _equity_symbols = sorted(
        row["tradingsymbol"] for row in rows
        if row.get("instrument_type") == "EQ" and _is_real_stock(row["tradingsymbol"])
    )
    try:  # BSE-only names (SENSEX & co.) — never overrides an NSE symbol
        for row in get_kite().instruments("BSE"):
            ts = row["tradingsymbol"]
            if ts not in _token_map:
                _token_map[ts] = row["instrument_token"]
                _bse_symbols.add(ts)
    except Exception:
        pass


def exchange_of(symbol: str) -> str:
    """Which exchange prefix to quote this symbol with."""
    return "BSE" if symbol in _bse_symbols else "NSE"


def get_token(symbol: str) -> int | None:
    """Return the instrument token for an NSE symbol/index, or None if unknown."""
    if not _token_map:
        _build_token_map()
    return _token_map.get(symbol)


def equity_symbols() -> list[str]:
    """All NSE equity trading symbols (covers Nifty 500 and every listed stock)."""
    if not _equity_symbols:
        _build_token_map()
    return _equity_symbols


# ---- Trend analysis (standard EMA + RSI read on daily candles) ----

def _ema(vals: list[float], period: int) -> float:
    k = 2 / (period + 1)
    e = vals[0]
    for v in vals[1:]:
        e = v * k + e * (1 - k)
    return e


def _rsi(closes: list[float], period: int = 14) -> float:
    if len(closes) <= period:
        return 50.0
    gains, losses = [], []
    for i in range(1, len(closes)):
        ch = closes[i] - closes[i - 1]
        gains.append(max(ch, 0.0))
        losses.append(max(-ch, 0.0))
    avg_g = sum(gains[:period]) / period
    avg_l = sum(losses[:period]) / period
    for i in range(period, len(gains)):  # Wilder smoothing
        avg_g = (avg_g * (period - 1) + gains[i]) / period
        avg_l = (avg_l * (period - 1) + losses[i]) / period
    if avg_l == 0:
        return 100.0
    rs = avg_g / avg_l
    return round(100 - 100 / (1 + rs), 1)


def trend_analysis(symbol: str) -> dict:
    """Standard multi-EMA + RSI trend read on daily candles for a stock/index."""
    if not is_connected().get("connected"):
        return {"error": "Not connected to Zerodha Kite."}
    tok = get_token(symbol)
    if not tok:
        return {"error": f"Unknown symbol: {symbol}"}
    import datetime
    to = datetime.date.today()
    frm = to - datetime.timedelta(days=420)
    try:
        candles = get_kite().historical_data(tok, frm, to, "day")
    except Exception as e:
        return {"error": f"Historical data unavailable: {e}"}
    if not candles or len(candles) < 60:
        return {"error": "Not enough history for this symbol."}

    closes = [c["close"] for c in candles]
    highs = [c["high"] for c in candles]
    lows = [c["low"] for c in candles]
    last = closes[-1]
    ema20, ema50, ema200 = _ema(closes, 20), _ema(closes, 50), _ema(closes, 200)
    rsi = _rsi(closes)
    hi52 = max(highs[-250:]) if len(highs) >= 250 else max(highs)
    lo52 = min(lows[-250:]) if len(lows) >= 250 else min(lows)

    if last > ema20 > ema50 > ema200:
        trend, score = "Strong Uptrend", 2
    elif last > ema50 and ema50 > ema200:
        trend, score = "Uptrend", 1
    elif last < ema20 < ema50 < ema200:
        trend, score = "Strong Downtrend", -2
    elif last < ema50 and ema50 < ema200:
        trend, score = "Downtrend", -1
    else:
        trend, score = "Sideways / Neutral", 0

    return {
        "symbol": symbol,
        "ltp": round(last, 2),
        "ema20": round(ema20, 2), "ema50": round(ema50, 2), "ema200": round(ema200, 2),
        "rsi": rsi,
        "high52": round(hi52, 2), "low52": round(lo52, 2),
        "pct_from_high": round((last - hi52) / hi52 * 100, 2),
        "trend": trend, "score": score,
        "spark": [round(c, 2) for c in closes[-60:]],  # last 60 closes for a mini chart
    }


def support_resistance(symbol: str) -> dict:
    """Classic pivot levels (2 support + 2 resistance) + volume read. Real data.
    OI-based walls will be added when the Option Chain feature is built."""
    if not is_connected().get("connected"):
        return {"error": "Not connected to Zerodha Kite."}
    tok = get_token(symbol)
    if not tok:
        return {"error": f"Unknown symbol: {symbol}"}
    import datetime
    to = datetime.date.today()
    frm = to - datetime.timedelta(days=120)
    try:
        candles = get_kite().historical_data(tok, frm, to, "day")
    except Exception as e:
        return {"error": f"Historical data unavailable: {e}"}
    if not candles:
        return {"error": "No data for this symbol."}

    last = candles[-1]
    H, L, C = last["high"], last["low"], last["close"]
    pp = (H + L + C) / 3
    r1, s1 = 2 * pp - L, 2 * pp - H
    r2, s2 = pp + (H - L), pp - (H - L)

    price = C  # prefer a live LTP if we can get one
    try:
        q = get_kite().ltp([f"{exchange_of(symbol)}:{symbol}"])
        price = list(q.values())[0]["last_price"]
    except Exception:
        pass

    vols = [c.get("volume", 0) or 0 for c in candles]
    volume, vol_note = None, None
    if any(vols):
        avg20 = sum(vols[-20:]) / min(20, len(vols))
        recent = sum(vols[-5:]) / 5
        prior = sum(vols[-20:-5]) / 15 if len(vols) >= 20 else recent
        trend = "rising" if recent > prior * 1.1 else "falling" if recent < prior * 0.9 else "steady"
        volume = {
            "avg20": int(avg20), "last": int(vols[-1]),
            "relvol": round(vols[-1] / avg20, 2) if avg20 else 0.0, "trend": trend,
        }
    else:
        vol_note = "Volume is not published for indices."

    return {
        "symbol": symbol,
        "date": str(last["date"])[:10],
        "price": round(price, 2),
        "levels": {
            "R2": round(r2, 2), "R1": round(r1, 2), "PP": round(pp, 2),
            "S1": round(s1, 2), "S2": round(s2, 2),
        },
        "volume": volume,
        "vol_note": vol_note,
    }

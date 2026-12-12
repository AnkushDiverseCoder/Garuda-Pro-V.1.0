"""screener_data.py — the Stock Screener's nightly table of every NSE stock.

Owner (12 Dec 2026): a universal, Tickertape-style screener for ALL NSE
stocks — not tied to any of our own scans.

How it works
  * Once a day, after the close, the server downloads ~400 days of daily
    candles for every NSE main-board stock (one Zerodha call each, at
    Zerodha's 3-a-second limit: ~15 minutes for ~2,200 stocks) and works out
    every number in screener_calc.py.
  * The result is ONE snapshot file shared by the whole team. Every filter,
    sort and page after that is answered from memory in milliseconds — and
    still works when the person screening has no Zerodha connection.
  * Index membership (Nifty 50 ... Microcap 250) and the sector of each stock
    come from NSE's own published index files, refreshed weekly.

Fundamentals (market cap, PE, ROE ...) are phase 2: they will be added to the
same rows, so the screen itself does not change.
"""
import datetime as dt
import json
import threading
import time
from pathlib import Path

import config
import kite_client as kite
import market_hours as mh
import screener_calc as calc
from ctx import set_current_user

_SNAP = Path(config.data_path("screener_snapshot.json"))
_IDX = Path(config.data_path("screener_indices.json"))
_lock = threading.Lock()
_snap_cache = {"mtime": None, "data": None}

DAYS = 420                    # calendar days of candles: covers 250 trading days + 200 EMA warm-up
THROTTLE = 0.36               # seconds per Zerodha call (their limit is 3 a second)
AUTO_AFTER = (18, 15)         # IST: build the day's table after this
_IDX_TTL = 7 * 86400

_ARCHIVE = "https://nsearchives.nseindia.com/content/indices/"
INDICES = [   # label, NSE file
    ("Nifty 50", "ind_nifty50list.csv"),
    ("Nifty Next 50", "ind_niftynext50list.csv"),
    ("Nifty 100", "ind_nifty100list.csv"),
    ("Nifty 200", "ind_nifty200list.csv"),
    ("Nifty 500", "ind_nifty500list.csv"),
    ("Nifty Midcap 150", "ind_niftymidcap150list.csv"),
    ("Nifty Smallcap 250", "ind_niftysmallcap250list.csv"),
    ("Nifty Microcap 250", "ind_niftymicrocap250_list.csv"),
    ("Nifty Total Market", "ind_niftytotalmarket_list.csv"),
]

_job = {"running": False, "done": 0, "total": 0, "failed": 0, "started": "",
        "finished": "", "error": "", "by": ""}


# ---------------------------------------------------------------- disk
def _read(p: Path, default):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return default


def _write(p: Path, data) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    tmp.replace(p)


def snapshot() -> dict | None:
    """The last built table (kept in memory until the file changes)."""
    try:
        m = _SNAP.stat().st_mtime
    except OSError:
        return None
    if _snap_cache["mtime"] != m:
        _snap_cache.update(mtime=m, data=_read(_SNAP, None))
    return _snap_cache["data"]


# ---------------------------------------------------------------- who is in which index
def indices(refresh: bool = False) -> dict:
    """{'members': {label: [symbols]}, 'sector': {symbol: industry}}."""
    cached = _read(_IDX, {})
    if cached.get("members") and not refresh and time.time() - cached.get("_ts", 0) < _IDX_TTL:
        return cached
    import stock_universe as su
    members, sector = {}, {}
    for label, f in INDICES:
        rows = su._fetch_csv(_ARCHIVE + f) or []
        syms = []
        for r in rows:
            s = str(r.get("Symbol") or "").strip().upper()
            if s:
                syms.append(s)
                ind = str(r.get("Industry") or "").strip()
                if ind:
                    sector.setdefault(s, ind)
        if syms:
            members[label] = syms
        elif cached.get("members", {}).get(label):      # keep last week's list
            members[label] = cached["members"][label]
    for s, ind in (cached.get("sector") or {}).items():
        sector.setdefault(s, ind)
    data = {"members": members, "sector": sector, "_ts": time.time()}
    if members:
        _write(_IDX, data)
    return data if members else cached or data


def _universe() -> list[dict]:
    """Every NSE main-board equity that Zerodha can give candles for."""
    import stock_universe as su
    listings = (su._load() or {}).get("listings") or {}
    kite.get_token("RELIANCE")                         # builds the token map
    toks = kite._token_map
    if listings:
        syms = [s for s in listings if s in toks]
    else:                                              # NSE file unreachable
        syms = [s for s in kite.equity_symbols()
                if "-" not in s or s in ("BAJAJ-AUTO", "M&M")]
    return [{"symbol": s, "name": (listings.get(s) or {}).get("company") or s,
             "token": toks[s]} for s in sorted(set(syms))]


# ---------------------------------------------------------------- the nightly build
def _completed(candles: list) -> list:
    """Drop today's candle while the market is still trading."""
    today = mh.today_ist()
    if candles and not mh.daily_candle_final() and str(candles[-1]["date"])[:10] == today.isoformat():
        return candles[:-1]
    return candles


def last_trading_day() -> dt.date:
    """The most recent day whose daily candle is final."""
    d = mh.today_ist()
    if not mh.daily_candle_final():
        d -= dt.timedelta(days=1)
    while d.weekday() >= 5 or mh.nse_holiday(d):
        d -= dt.timedelta(days=1)
    return d


def _fno() -> dict:
    import option_data
    try:
        rows = option_data._rows("NFO")
    except Exception:
        return {}
    lots = {}
    for r in sorted(rows, key=lambda r: r.get("expiry") or dt.date.max):
        if r.get("instrument_type") == "FUT" and r.get("name") and r["name"] not in lots:
            lots[r["name"]] = int(r.get("lot_size") or 0)
    return lots


def build(by: str = "admin", limit: int | None = None) -> dict:
    """Download every stock and write the snapshot. Runs in a thread."""
    set_current_user(by if by != "auto" else "admin")
    _job.update(running=True, done=0, total=0, failed=0, error="", by=by,
                started=mh.stamp("%d %b %Y %H:%M"), finished="")
    try:
        if not kite.is_connected(force=True).get("connected"):
            raise RuntimeError("Zerodha is not connected for the Admin, so the "
                               "screener could not download today's prices.")
        uni = _universe()[:limit] if limit else _universe()
        if not uni:
            raise RuntimeError("Could not read the NSE stock list.")
        _job["total"] = len(uni)
        idx = indices()
        member_of = {}
        for label, syms in idx["members"].items():
            for s in syms:
                member_of.setdefault(s, []).append(label)
        lots = _fno()
        k = kite.get_kite()
        to = mh.today_ist()
        frm = to - dt.timedelta(days=DAYS)

        bench = None
        ntok = kite.get_token("NIFTY 50")
        if ntok:
            try:
                bench = calc.bench_from(_completed(k.historical_data(ntok, frm, to, "day")))
            except Exception:
                bench = None

        rows, fails, as_of = [], [], None
        for st in uni:
            t0 = time.time()
            try:
                candles = _completed(k.historical_data(st["token"], frm, to, "day"))
                m = calc.metrics(candles, bench)
            except Exception as e:
                msg = str(e)
                if "token" in msg.lower() and ("invalid" in msg.lower() or "expired" in msg.lower()):
                    raise RuntimeError("Zerodha logged out during the download. Connect again and retry.")
                m, fails = None, fails + [st["symbol"]]
            if m:
                s = st["symbol"]
                m.update(symbol=s, name=st["name"], sector=idx["sector"].get(s) or "Not classified",
                         indices=member_of.get(s, []), fno="Yes" if s in lots else "No",
                         lot=lots.get(s))
                rows.append(m)
                as_of = max(as_of or m["as_of"], m["as_of"])
            _job["done"] += 1
            _job["failed"] = len(fails)
            wait = THROTTLE - (time.time() - t0)
            if wait > 0:
                time.sleep(wait)

        if not rows:
            raise RuntimeError("Zerodha returned no prices.")
        # a stock that has not traded for days would show stale numbers as today's
        stale = [r["symbol"] for r in rows if r["as_of"] < as_of]
        snap = {"built_at": mh.stamp("%d %b %Y %I:%M %p"), "as_of": as_of, "count": len(rows),
                "failed": fails, "stale": stale, "rows": rows,
                "nifty": (bench or {}).get("_ret")}
        with _lock:
            _write(_SNAP, snap)
        return {"ok": True, "count": len(rows)}
    except Exception as e:
        _job["error"] = str(e)
        return {"error": str(e)}
    finally:
        _job.update(running=False, finished=mh.stamp("%d %b %Y %H:%M"))
        set_current_user(None)


def start_build(by: str = "admin") -> dict:
    if _job["running"]:
        return {"started": False, "error": "The screener data is already being updated.", **status()}
    threading.Thread(target=build, args=(by,), daemon=True, name="screener-build").start()
    time.sleep(0.2)
    return {"started": True, **status()}


def status() -> dict:
    s = snapshot()
    return {**_job, "built_at": (s or {}).get("built_at"), "as_of": (s or {}).get("as_of"),
            "count": (s or {}).get("count", 0),
            "fresh": bool(s) and s.get("as_of") == last_trading_day().isoformat()}


def _auto_loop():
    """Every 10 minutes: after 18:15 IST (or before 9 AM for a missed
    evening), build once for the latest trading day if Zerodha is connected."""
    while True:
        try:
            now = mh.now_ist()
            s = snapshot()
            want = last_trading_day().isoformat()
            window = (now.hour, now.minute) >= AUTO_AFTER or now.hour < 9
            cool = time.time() - _fail_ts[0] > 3600          # a failed try waits an hour
            if window and cool and not _job["running"] and (not s or s.get("as_of") != want):
                set_current_user("admin")
                ok = kite.is_connected().get("connected")
                set_current_user(None)
                if ok and build("auto").get("error"):
                    _fail_ts[0] = time.time()
        except Exception:
            pass
        time.sleep(600)


_started = False
_fail_ts = [0.0]


def start_auto():
    global _started
    if not _started:
        _started = True
        threading.Thread(target=_auto_loop, daemon=True, name="screener-auto").start()

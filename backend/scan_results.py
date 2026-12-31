"""
scan_results.py — the evening result checker (owner, 11 Dec 2026, Part C).

For every option scan that suggested a trade, replay the report's own plan on
the REAL 5-minute option prices from Zerodha for that day:
  entry  = the report's entry premium, from the first full 5-minute candle
           after the scan time
  exits  = stop loss, target, spot invalidation level or time exit — whichever
           comes first. If a stop and a target fall inside the same candle we
           count the STOP (the careful answer).
           When the spot level (the "safety exit") closes the trade, the result
           without it — stop loss, target and time exit only — is kept too.
  P&L    = (exit − entry) × quantity, before brokerage and taxes.
One option leg uses each candle's high and low. Spreads, straddles and iron
flies are judged on the whole position's value at each candle's close.
NO TRADE scans record how far the underlying then moved, so missed moves show.

Zerodha keeps minute prices only while a contract is live, so this runs the
SAME evening (15:45 IST, by itself). The Admin can also run it for any dates
whose contracts have not expired yet. Reads the report; never changes it.
"""

import datetime
import json
import re
import threading
import time

import config
import history
import kite_client as kc
import market_hours as mh
import option_data
from ctx import set_current_user

_IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
_STATE = config.data_path("scan_results_state.json")
AUTO_AT = (15, 45)                     # the evening run, IST
DEFAULT_EXIT = (15, 15)
_PAUSE = 0.35                          # Kite allows ~3 history calls a second
_job = {"running": False, "done": 0, "total": 0, "started": "", "finished": "", "by": "", "note": ""}
_job_lock = threading.Lock()


# ---------------------------------------------------------------- helpers
def _num(v):
    try:
        return float(str(v).replace(",", "")) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


def _hhmm(text, default=DEFAULT_EXIT):
    m = re.search(r"(\d{1,2})[:.](\d{2})", str(text or ""))
    if not m:
        return default
    h, mi = int(m.group(1)), int(m.group(2))
    if h < 9 and h + 12 <= 15:
        h += 12                                   # "3:15" written without pm
    return min((h, mi), (15, 25))


def _when(dt: datetime.datetime) -> str:
    return dt.astimezone(_IST).strftime("%H:%M")


def invalidation(text: str, decision: str, spot=None):
    """('above'|'below', level) from text like 'NIFTY above 26,020', or None."""
    if not text:
        return None
    nums = [_num(x) for x in re.findall(r"\d[\d,]*\.?\d*", str(text))]
    nums = [n for n in nums if n]
    if spot:
        nums = [n for n in nums if 0.8 * spot <= n <= 1.2 * spot] or []
    if not nums:
        return None
    t = str(text).lower()
    if "above" in t or "over" in t or "crosses up" in t:
        way = "above"
    elif "below" in t or "under" in t or "breaks down" in t:
        way = "below"
    else:
        d = (decision or "").upper()
        way = "above" if ("PUT BUY" in d or "CALL SELL" in d or "BEAR" in d) else \
              "below" if ("CALL BUY" in d or "PUT SELL" in d or "BULL" in d) else None
    return (way, nums[0]) if way else None


def _candles(k, token, day, frm, to):
    start = datetime.datetime.combine(day, datetime.time(9, 15))
    end = datetime.datetime.combine(day, datetime.time(15, 30))
    rows = k.historical_data(token, start, end, "5minute")
    time.sleep(_PAUSE)
    out = []
    for c in rows or []:
        d = c["date"]
        if d.tzinfo is None:
            d = d.replace(tzinfo=_IST)
        hm = (d.astimezone(_IST).hour, d.astimezone(_IST).minute)
        if frm <= hm < to:
            out.append({**c, "date": d})
    return out


def _find_row(rows, name, expiry, strike, otype, symbol=""):
    if symbol:
        for r in rows:
            if r.get("tradingsymbol") == symbol:
                return r
    for r in rows:
        if (r.get("name") == name and str(r.get("expiry")) == str(expiry)
                and r.get("instrument_type") == otype and abs(float(r.get("strike") or 0) - strike) < 0.01):
            return r
    return None


# ---------------------------------------------------------------- one scan
def check(rec: dict) -> dict:
    """The result of one saved scan (a dict to store in meta.result)."""
    m = rec.get("meta") or {}
    card = m.get("card") or {}
    chart = m.get("chart") or {}
    t = card.get("trade") or {}
    decision = (card.get("decision") or m.get("decision") or "").upper()
    now = mh.now_ist().isoformat(timespec="seconds")
    base = {"checked_at": now}
    try:
        scan_dt = datetime.datetime.fromisoformat(rec["created_at"])
        if scan_dt.tzinfo is None:
            scan_dt = scan_dt.replace(tzinfo=_IST)
        scan_dt = scan_dt.astimezone(_IST)
    except Exception:
        return {**base, "status": "unchecked", "how": "No scan time saved."}
    day = scan_dt.date()
    # entry on the first FULL 5-minute candle after the scan
    mins = scan_dt.hour * 60 + scan_dt.minute + (1 if scan_dt.second else 0)
    mins = -(-mins // 5) * 5
    frm = (mins // 60, mins % 60)
    if day.weekday() >= 5 or frm < (9, 15) or frm >= (15, 25):
        return {**base, "status": "unchecked", "how": "Scanned while the market was closed — there was no live entry."}
    exit_at = _hhmm(t.get("time_exit"))
    if frm >= exit_at:
        return {**base, "status": "unchecked", "how": f"Scanned after the report's own time exit ({exit_at[0]}:{exit_at[1]:02d})."}

    try:
        info = option_data.resolve(m.get("target") or "", rec.get("subject") or rec.get("title") or "")
    except Exception as e:
        return {**base, "status": "unchecked", "how": str(e)}
    uid = rec.get("user_id") or "admin"
    k, who = None, None
    for w in dict.fromkeys((uid, "admin")):
        set_current_user(w)
        if kc.is_connected(uid=w).get("connected"):
            k, who = kc.get_kite(w), w
            break
    if k is None:
        return {**base, "status": "pending", "how": "Zerodha is not connected — will try again."}

    try:
        spot_tok = (k.ltp([info["spot"]]).get(info["spot"]) or {}).get("instrument_token")
        spot_c = _candles(k, spot_tok, day, frm, exit_at) if spot_tok else []
    except Exception:
        spot_c = []
    spot_at = {c["date"]: c for c in spot_c}

    if not decision or "NO TRADE" in decision:
        if len(spot_c) >= 2:
            a, b = spot_c[0]["open"], spot_c[-1]["close"]
            hi, lo = max(c["high"] for c in spot_c), min(c["low"] for c in spot_c)
            return {**base, "status": "no-trade", "spot_move": round(b - a, 2),
                    "how": f"{info['label']} moved {b - a:+,.0f} pts from {_when(spot_c[0]['date'])} to {_when(spot_c[-1]['date'])} "
                           f"(range {lo:,.0f}–{hi:,.0f})."}
        return {**base, "status": "no-trade", "how": "No trade suggested."}

    legs = [l for l in (t.get("legs") or []) if _num(l.get("strike")) and l.get("option_type")]
    if not legs:
        return {**base, "status": "unchecked", "how": "The report gave no strike to check."}
    expiry = chart.get("expiry") or m.get("expiry")
    try:
        set_current_user(who)
        rows = option_data._rows(info["seg"])
    except Exception as e:
        return {**base, "status": "pending", "how": f"Zerodha instrument list not available ({e})."}

    series = []
    for l in legs:
        r = _find_row(rows, info["name"], expiry, _num(l["strike"]), str(l["option_type"]).upper(), l.get("symbol") or "")
        if not r:
            return {**base, "status": "no-data",
                    "how": f"{int(_num(l['strike']))} {l['option_type']} is no longer listed — the contract has expired, so Zerodha has no prices for it."}
        try:
            c = _candles(k, r["instrument_token"], day, frm, exit_at)
        except Exception as e:
            return {**base, "status": "pending", "how": f"Zerodha price history not available ({str(e)[:80]})."}
        if not c:
            return {**base, "status": "no-data", "how": f"Zerodha returned no prices for {r['tradingsymbol']}."}
        series.append({"leg": l, "sym": r["tradingsymbol"], "sign": -1 if str(l.get("action")).upper() == "SELL" else 1,
                       "by": {x["date"]: x for x in c}, "first": c[0]})

    lot = _num(t.get("lot_size")) or _num(chart.get("lot_size")) or _num(m.get("lot_size")) or 1
    qty = _num(t.get("quantity")) or ((_num(t.get("lots")) or 1) * lot)
    inval = invalidation(t.get("invalidation") or "", decision, _num(chart.get("spot") or m.get("spot")))
    sl, tg = _num(t.get("stop_loss")), _num(t.get("target"))
    times = sorted(set.intersection(*[set(s["by"]) for s in series]))
    if not times:
        return {**base, "status": "no-data", "how": "The legs' prices do not line up in time."}

    def entry_of(s):
        e = _num(s["leg"].get("entry"))
        if e is None and len(series) == 1:
            e = _num(t.get("entry_premium"))
        return e if e is not None else s["first"]["open"]

    single = len(series) == 1 and series[0]["sign"] == 1
    sells = not single and any(s["sign"] < 0 for s in series)

    def broke(ts):
        """The spot touched the report's invalidation level (the "safety exit") inside this candle."""
        sp = spot_at.get(ts)
        return bool(inval and sp and ((inval[0] == "above" and sp["high"] >= inval[1])
                                      or (inval[0] == "below" and sp["low"] <= inval[1])))

    if single:
        by = series[0]["by"]
        start = entry_of(series[0])
        val = lambda ts: by[ts]["close"]
    else:
        entry_net = sum(s["sign"] * entry_of(s) for s in series)
        # long straddle: combined premium; hedged sale: cost to close
        val = (lambda ts: -sum(s["sign"] * s["by"][ts]["close"] for s in series)) if sells else \
              (lambda ts: sum(s["sign"] * s["by"][ts]["close"] for s in series))
        start = -entry_net if sells else entry_net
    sl_ok = sl is not None and (sl > start if sells else sl < start)
    tg_ok = tg is not None and (tg < start if sells else tg > start)

    def play(safety: bool) -> dict:
        """Replay the plan, with or without the safety exit."""
        how, px, ts_ = "Time exit", None, None
        for ts in times:
            if single:
                hit_sl, hit_tg, at_sl, at_tg = sl_ok and by[ts]["low"] <= sl, tg_ok and by[ts]["high"] >= tg, sl, tg
            else:
                v = val(ts)
                hit_sl = sl_ok and (v >= sl if sells else v <= sl)
                hit_tg = tg_ok and (v <= tg if sells else v >= tg)
                at_sl = at_tg = v
            if hit_sl:
                how, px, ts_ = "Stop-loss hit", at_sl, ts
            elif safety and broke(ts):
                how, px, ts_ = "Invalidation exit", val(ts), ts
            elif hit_tg:
                how, px, ts_ = "Target hit", at_tg, ts
            if ts_:
                break
        if ts_ is None:
            ts_ = times[-1]
            px = val(ts_)
        pts = (start - px) if sells else (px - start)
        pnl = round(pts * qty)
        shown = ts_ + datetime.timedelta(minutes=5) if how == "Time exit" else ts_   # a time exit is at the candle's close
        return {"status": "win" if pnl > 0 else "loss" if pnl < 0 else "flat", "how": how, "exit": round(px, 2),
                "exit_time": _when(shown), "points": round(pts, 2), "pnl_inr": pnl}

    res = {**base, **play(True), "entry": round(start, 2), "quantity": qty,
           "basis": "candle high/low" if single else "whole position at each 5-minute close",
           "symbols": [s["sym"] for s in series]}
    if res["how"] == "Invalidation exit":
        # owner, 31 Dec 2026: show both — the result above follows the safety exit, "plain" ignores it
        res["safety"] = {"way": inval[0], "level": inval[1]}
        res["plain"] = play(False)
    return res


# ---------------------------------------------------------------- many scans
_FINAL = {"win", "loss", "flat", "no-trade", "unchecked", "no-data"}


def _due(rec, force):
    m = rec.get("meta") or {}
    if not m.get("side"):
        return False
    res = m.get("result") or {}
    if force or res.get("status") not in _FINAL:
        return True
    # an older safety-exit result without its second answer: fill it while the contract is still live
    exp = str((m.get("chart") or {}).get("expiry") or m.get("expiry") or "")[:10]
    return res.get("how") == "Invalidation exit" and "plain" not in res and exp >= mh.now_ist().date().isoformat()


def run(start: str, end: str, force: bool = False, by: str = "auto") -> dict:
    """Check every due option scan from `start` to `end` (YYYY-MM-DD)."""
    with _job_lock:
        if _job["running"]:
            return {"started": False, "error": "A result check is already running."}
        todo = [r for r in history._read()
                if start <= (r.get("created_at") or "")[:10] <= end and _due(r, force)]
        _job.update(running=True, done=0, total=len(todo), started=mh.stamp(), finished="", by=by, note="")
    try:
        for r in todo:
            try:
                res = check(r)
            except Exception as e:
                res = {"status": "pending", "how": f"Check failed: {str(e)[:120]}", "checked_at": mh.stamp()}
            old = ((r.get("meta") or {}).get("result") or {}).get("status")
            if old in ("win", "loss", "flat") and res.get("status") not in ("win", "loss", "flat"):
                res = None                       # prices are gone now: keep the result we already have
            if res:
                history.update_meta(r["id"], {"result": res})
            _job["done"] += 1
    finally:
        _job.update(running=False, finished=mh.stamp())
        set_current_user(None)
    return {"started": True, "checked": len(todo)}


def start_background(start, end, force=False, by="admin") -> dict:
    if _job["running"]:
        return {"started": False, "error": "A result check is already running.", **status()}
    threading.Thread(target=run, args=(start, end, force, by), daemon=True).start()
    time.sleep(0.2)
    return {"started": True, **status()}


def status() -> dict:
    return dict(_job)


def _last_auto() -> str:
    try:
        return json.loads(open(_STATE, encoding="utf-8").read()).get("last_auto", "")
    except Exception:
        return ""


RETRY_EVERY = 15 * 60                  # seconds between retries of a waiting result


def _waiting_ready(now) -> tuple[str, str] | None:
    """Scans still WAITING for a result (e.g. Zerodha was not connected at
    3:45 pm) that can be checked now: from the past 7 days, today's only after
    3:45 pm, and only when the Zerodha of the member who ran it — or the
    Admin's — is connected. Returns the (first, last) day to check, or None.
    (owner, 14 Dec 2026: "i want the result to be perfect as any can connect it")"""
    today = now.date()
    last = today if (now.hour, now.minute) >= AUTO_AT else today - datetime.timedelta(days=1)
    first = today - datetime.timedelta(days=7)
    days, owners = [], set()
    for r in history._read():
        m = r.get("meta") or {}
        day = (r.get("created_at") or "")[:10]
        if m.get("side") and (m.get("result") or {}).get("status") == "pending" and first.isoformat() <= day <= last.isoformat():
            days.append(day)
            owners.add(r.get("user_id") or "admin")
    if not days:
        return None
    if not any(kc.is_connected(uid=w).get("connected") for w in owners | {"admin"}):
        return None
    return min(days), max(days)


def _auto_loop():
    """Every 5 minutes: after 15:45 IST on a weekday, check today's scans once
    (and retry any from the past 7 days that are still waiting). Then, any
    time, a result still waiting is checked again as soon as a Zerodha that
    can read it is connected (at most every 15 minutes)."""
    last_retry = 0.0
    while True:
        try:
            now = mh.now_ist()
            today = now.date().isoformat()
            if now.weekday() < 5 and (now.hour, now.minute) >= AUTO_AT and _last_auto() != today:
                # today's scans + any still waiting from the past week
                # (e.g. Zerodha was not connected that evening)
                run((now.date() - datetime.timedelta(days=7)).isoformat(), today, by="auto")
                with open(_STATE, "w", encoding="utf-8") as f:
                    json.dump({"last_auto": today}, f)
                last_retry = time.time()
            elif time.time() - last_retry >= RETRY_EVERY and not _job["running"]:
                span = _waiting_ready(now)
                if span:
                    last_retry = time.time()
                    run(span[0], span[1], by="auto-retry")
        except Exception:
            pass
        time.sleep(300)


_started = False


def start_auto():
    global _started
    if not _started:
        _started = True
        threading.Thread(target=_auto_loop, daemon=True, name="scan-results").start()

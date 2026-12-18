"""
intraday_five.py — Dashboard → Top Movers → "Intraday 5" (owner, 18 Dec 2026).

Five cash-intraday stocks from five sectors (plus spares), chosen because
their beta, daily move and turnover held up every year 2021–2026. For each
stock, every finished 5-minute candle of today is checked against the two
standard rules the owner approved (backtested 7 Oct – 17 Dec 2026):

  ORB + VWAP   needs the stock "in play" (gap > 0.5 % or first-15-min
               volume > 1.5x its 10-day average) and an opening range
               (9:15–9:30) no wider than its 14-day ATR. A 5-min close
               beyond the range, on the right side of VWAP, Nifty on the
               same side of its VWAP, the stock stronger (weaker) than Nifty,
               candle volume > 1.5x the last 6 candles, before 1:30 pm.
               Stop = just past VWAP or the range middle (the nearer one).
  VWAP pullback  10:00–1:30: every close since 9:30 on one side of VWAP,
               price touches VWAP, then the first candle in the trend's
               colour that closes back on the right side. Stop = just past
               the dip's extreme.
  Both: target 1.5x risk, stop to cost at 1x risk, exit by 3:10 pm,
  quantity for RISK_INR (owner: ₹1,000) — at most 2 setups a day in total
  across the main five (later ones are marked "day limit").

Information only: it never places an order and keeps no paper record.
The list is the Admin's (Settings → Intraday 5); `check()` gives the
5-year beta / daily-move / turnover table used to choose it.
"""

import datetime
import json
import math
import threading
import time
from pathlib import Path

import config
import kite_client as kc
import market_hours as mh
from ctx import set_current_user

RISK_INR = 1000
MAX_POSITION = 500_000            # quantity is also capped so one position stays ≤ ₹5 lakh
MAX_SETUPS = 2
DEFAULT = {"main": ["SHRIRAMFIN", "HINDALCO", "COFORGE", "BHEL", "DLF"],
           "spares": ["BANKBARODA", "ADANIENT", "M&M", "TRENT"]}
SECTOR = {"SHRIRAMFIN": "Finance (NBFC)", "HINDALCO": "Metal", "COFORGE": "IT", "BHEL": "Capital goods",
          "DLF": "Realty", "BANKBARODA": "Bank", "ADANIENT": "Energy / Infra", "M&M": "Auto", "TRENT": "Retail"}

_FILE = Path(config.data_path("intraday_five.json"))
_lock = threading.Lock()
_cache: dict = {}                  # (day, slot, spares) -> result
_daily: dict = {}                  # (day, sym) -> {prev, atr, f15}
_busy = threading.Lock()


# ---------------- the list ----------------
def get_list() -> dict:
    try:
        d = json.loads(_FILE.read_text(encoding="utf-8"))
        if d.get("main"):
            return {"main": d["main"][:5], "spares": d.get("spares", [])[:6], "changed_at": d.get("changed_at", "")}
    except Exception:
        pass
    return {**DEFAULT, "changed_at": ""}


def set_list(main: list, spares: list) -> dict:
    clean = lambda L: list(dict.fromkeys(str(s).strip().upper() for s in L if str(s).strip()))
    main, spares = clean(main)[:5], [s for s in clean(spares) if s not in clean(main)][:6]
    if len(main) != 5:
        return {"error": "Pick exactly five main stocks."}
    try:
        bad = [s for s in main + spares if not kc.get_token(s)]
    except Exception:
        bad = []
    if bad:
        return {"error": f"Not an NSE stock: {', '.join(bad)}"}
    d = {"main": main, "spares": spares, "changed_at": mh.now_ist().isoformat(timespec="seconds")}
    with _lock:
        _FILE.write_text(json.dumps(d), encoding="utf-8")
        _cache.clear()
    return d


# ---------------- the rules (pure: bars in, setups out) ----------------
def _vwaps(bars, use_volume=True):
    out, pv, vol, tps = [], 0.0, 0.0, []
    for b in bars:
        tp = (b["high"] + b["low"] + b["close"]) / 3
        tps.append(tp)
        pv += tp * (b["volume"] or 0)
        vol += b["volume"] or 0
        out.append(pv / vol if use_volume and vol > 0 else sum(tps) / len(tps))
    return out


def _plan(kind, side, b, sl):
    entry = b["close"]
    risk = abs(entry - sl)
    if risk <= 0:
        return None
    qty = int(min(math.floor(RISK_INR / risk), math.floor(MAX_POSITION / entry)))
    return {"kind": kind, "side": "BUY" if side == 1 else "SELL", "time": b["t"], "entry": round(entry, 2),
            "sl": round(sl, 2), "target": round(entry + side * 1.5 * risk, 2),
            "cost_at": round(entry + side * risk, 2), "qty": qty, "risk": round(risk * qty)}


def evaluate(bars: list, nifty: list, prev: float, atr: float | None, f15avg: float | None,
             nifty_prev: float | None = None) -> dict:
    """bars / nifty: today's FINISHED 5-min candles {t:'HH:MM', open, high, low, close, volume}."""
    res = {"setups": [], "orb": "", "pullback": ""}
    if not bars:
        res["orb"] = "Waiting for the first candles"
        return res
    vw = _vwaps(bars)
    nmap = dict(zip((b["t"] for b in nifty), zip((b["close"] for b in nifty), _vwaps(nifty, use_volume=False))))
    nprev = nifty_prev or (nifty[0]["open"] if nifty else None)
    last = bars[-1]
    res.update(ltp=last["close"], pct=round((last["close"] / prev - 1) * 100, 2) if prev else None,
               vwap=round(vw[-1], 2), above_vwap=last["close"] > vw[-1])
    nl = nmap.get(last["t"])
    if nl and nprev and prev:
        res["nifty_pct"] = round((nl[0] / nprev - 1) * 100, 2)
        res["vs_nifty"] = "stronger" if last["close"] / prev - 1 > nl[0] / nprev - 1 else "weaker"
    first = [b for b in bars if b["t"] < "09:30"]
    if len(first) < 3:
        res["orb"] = "Opening range forms at 9:30"
        res["pullback"] = "Watches from 10:00"
        return res
    oh, ol = max(b["high"] for b in first), min(b["low"] for b in first)
    om = (oh + ol) / 2
    gap = abs(bars[0]["open"] / prev - 1) if prev else 0
    relv = (sum(b["volume"] or 0 for b in first) / f15avg) if f15avg else None
    inplay = gap > 0.005 or (relv or 0) > 1.5
    wide = atr is not None and (oh - ol) > atr
    res.update(or_high=round(oh, 2), or_low=round(ol, 2), gap_pct=round(gap * 100, 2),
               relv=round(relv, 2) if relv else None, in_play=inplay, wide=wide, atr=round(atr, 2) if atr else None)

    def nifty_at(t):
        return nmap.get(t)

    def chg(price):
        return price / prev - 1 if prev else 0

    # ---- Setup 1: ORB + VWAP ----
    if wide:
        res["orb"] = "Skip today — opening range wider than the normal daily move"
    elif not inplay:
        res["orb"] = "Not in play today (no gap, no extra volume)"
    else:
        res["orb"] = "Watching for a break of the opening range"
        for i in range(3, len(bars)):
            b = bars[i]
            if b["t"] >= "13:30":
                res["orb"] = "No break before 1:30 pm"
                break
            n = nifty_at(b["t"])
            prev6 = [x["volume"] or 0 for x in bars[max(0, i - 6):i]]
            if not n or len(prev6) < 3:
                continue
            v6 = sum(prev6) / len(prev6)
            volok = v6 > 0 and (b["volume"] or 0) > 1.5 * v6
            nchg = n[0] / nprev - 1 if nprev else 0
            side = 0
            if b["close"] > oh and b["close"] > vw[i] and n[0] > n[1] and chg(b["close"]) > nchg and volok:
                side = 1
            elif b["close"] < ol and b["close"] < vw[i] and n[0] < n[1] and chg(b["close"]) < nchg and volok:
                side = -1
            if side:
                ref = max(vw[i], om) if side == 1 else min(vw[i], om)
                p = _plan("ORB", side, b, ref * (1 - side * 0.0005))
                if p:
                    res["setups"].append(p)
                    res["orb"] = ""
                break

    # ---- Setup 2: VWAP pullback ----
    t_last = bars[-1]["t"]
    res["pullback"] = ("Watches from 10:00" if t_last < "10:00" else "No pullback setup before 1:30 pm"
                       if t_last >= "13:30" else "Watching for a pullback to VWAP")
    for side in (1, -1):
        for i in range(3, len(bars)):
            b = bars[i]
            if b["t"] < "10:00":
                continue
            if b["t"] >= "13:30":
                break
            if not all(side * (bars[k]["close"] - vw[k]) > 0 for k in range(3, i)):
                break                                   # lost VWAP before any touch: not a trend day
            touch = b["low"] <= vw[i] if side == 1 else b["high"] >= vw[i]
            if not touch:
                continue
            for j in range(i, min(i + 12, len(bars))):
                d = bars[j]
                if d["t"] >= "13:30":
                    break
                if side * (d["close"] - d["open"]) > 0 and side * (d["close"] - vw[j]) > 0:
                    seg = bars[i:j + 1]
                    sl = min(x["low"] for x in seg) * (1 - 0.0005) if side == 1 else max(x["high"] for x in seg) * (1 + 0.0005)
                    p = _plan("VWAP pullback", side, d, sl)
                    if p:
                        res["setups"].append(p)
                    break
            break
    if res["setups"] and any(s["kind"] == "VWAP pullback" for s in res["setups"]):
        res["pullback"] = ""
    res["setups"].sort(key=lambda s: s["time"])
    return res


# ---------------- live data ----------------
def _kite(uid):
    for w in dict.fromkeys((uid or "admin", "admin")):
        set_current_user(w)
        if kc.is_connected(uid=w).get("connected"):
            return kc.get_kite(w)
    return None


def _bars(rows, now):
    out = []
    for r in rows or []:
        d = r["date"]
        d = d.replace(tzinfo=None) if hasattr(d, "tzinfo") else d
        if d + datetime.timedelta(minutes=5) > now:     # still forming
            continue
        out.append({"t": d.strftime("%H:%M"), "open": r["open"], "high": r["high"], "low": r["low"],
                    "close": r["close"], "volume": r.get("volume") or 0})
    return out


def _day_facts(k, sym, token, today):
    key = (today, sym)
    if key in _daily:
        return _daily[key]
    d0 = datetime.datetime.combine(today, datetime.time(0, 0))
    days = [r for r in (k.historical_data(token, d0 - datetime.timedelta(days=45), d0 - datetime.timedelta(minutes=1), "day") or [])]
    time.sleep(0.34)
    prev = days[-1]["close"] if days else None
    trs = []
    for a, b in zip(days, days[1:]):
        trs.append(max(b["high"] - b["low"], abs(b["high"] - a["close"]), abs(b["low"] - a["close"])))
    atr = sum(trs[-14:]) / 14 if len(trs) >= 14 else None
    f15 = None
    try:
        m5 = k.historical_data(token, d0 - datetime.timedelta(days=21), d0 - datetime.timedelta(minutes=1), "5minute") or []
        time.sleep(0.34)
        by = {}
        for r in m5:
            dt = r["date"]
            if dt.strftime("%H:%M") < "09:30":
                by[dt.date()] = by.get(dt.date(), 0) + (r.get("volume") or 0)
        last10 = [by[d] for d in sorted(by)[-10:]]
        f15 = sum(last10) / len(last10) if last10 else None
    except Exception:
        pass
    _daily[key] = {"prev": prev, "atr": atr, "f15": f15}
    return _daily[key]


def _compute(uid, spares: bool) -> dict:
    now = mh.now_ist()
    today = now.date()
    lst = get_list()
    k = _kite(uid)
    if k is None:
        return {"connected": False, "note": "Connect Zerodha to see the Intraday 5 checks."}
    d0 = datetime.datetime.combine(today, datetime.time(9, 15))
    trading = now.weekday() < 5 and not mh.nse_holiday(today)
    syms = lst["main"] + (lst["spares"] if spares else [])
    try:
        ntok = kc.get_token("NIFTY 50")
        nrows = k.historical_data(ntok, d0, now, "5minute") if trading and now >= d0 else []
        time.sleep(0.34)
        nday = k.historical_data(ntok, d0 - datetime.timedelta(days=10), d0 - datetime.timedelta(hours=10), "day") or []
        nifty_prev = nday[-1]["close"] if nday else None
    except Exception as e:
        return {"connected": True, "error": f"Zerodha price history not available ({str(e)[:80]})."}
    nifty = _bars(nrows, now)
    rows = []
    for sym in syms:
        r = {"sym": sym, "sector": SECTOR.get(sym, ""), "spare": sym not in lst["main"]}
        try:
            tok = kc.get_token(sym)
            if not tok:
                raise ValueError("unknown symbol")
            f = _day_facts(k, sym, tok, today)
            raw = k.historical_data(tok, d0, now, "5minute") if trading and now >= d0 else []
            time.sleep(0.34)
            r.update(evaluate(_bars(raw, now), nifty, f["prev"], f["atr"], f["f15"], nifty_prev))
            if not trading:
                r["orb"] = "Market closed today"
                r["pullback"] = ""
        except Exception as e:
            r["error"] = f"No data ({str(e)[:60]})"
        rows.append(r)
    # at most 2 setups a day across the main five (earliest first); spares are not counted
    taken = sorted(((s["time"], r["sym"], s) for r in rows if not r["spare"] for s in r.get("setups", [])), key=lambda x: x[0])
    for n, (_, _, s) in enumerate(taken):
        s["limited"] = n >= MAX_SETUPS
    used = min(len(taken), MAX_SETUPS)
    after = now.strftime("%H:%M") >= "13:30"
    return {"connected": True, "as_of": now.strftime("%H:%M"), "day": today.isoformat(), "rows": rows,
            "used": used, "max": MAX_SETUPS, "risk_inr": RISK_INR, "after_cutoff": after,
            "changed_at": lst["changed_at"]}


def status(uid, spares: bool = False) -> dict:
    """Cached per 5-minute candle (+10 s so the candle has closed everywhere)."""
    now = mh.now_ist() - datetime.timedelta(seconds=10)
    key = (now.date().isoformat(), (now.hour * 60 + now.minute) // 5, bool(spares))
    hit = _cache.get(key)
    if hit:
        return hit
    with _busy:
        hit = _cache.get(key)
        if hit:
            return hit
        out = _compute(uid, spares)
        if out.get("connected") and not out.get("error"):
            for k_ in [k_ for k_ in _cache if k_[0] != key[0] or k_[1] < key[1] - 1]:
                _cache.pop(k_, None)
            _cache[key] = out
        return out


def bell_items(today: datetime.date) -> list[dict]:
    """Bell: one item per setup on the main five (within the day limit), read
    from the latest cached check; a stale cache starts a fresh check in the
    background so the bell never waits for Zerodha."""
    now = mh.now_ist()
    if now.weekday() >= 5 or mh.nse_holiday(today) or not ("09:30" <= now.strftime("%H:%M") <= "15:30"):
        return []
    t = now - datetime.timedelta(seconds=10)
    key = (today.isoformat(), (t.hour * 60 + t.minute) // 5, False)
    latest = None
    for k_, v in sorted(_cache.items(), reverse=True):
        if k_[0] == today.isoformat():
            latest = v
            break
    if key not in _cache and not _busy.locked():
        threading.Thread(target=lambda: status("admin", False), daemon=True).start()
    items = []
    for r in (latest or {}).get("rows", []):
        if r.get("spare"):
            continue
        for s in r.get("setups", []):
            if s.get("limited"):
                continue
            items.append({"id": f"intra5:{today}:{r['sym']}:{s['kind']}:{s['side']}",
                          "ts": f"{today.isoformat()}T{s['time']}:00+05:30", "kind": "setup",
                          "title": f"Intraday 5 — {r['sym']} {s['side']} setup ({s['kind']})",
                          "text": f"Entry ~{s['entry']} · SL {s['sl']} · Target {s['target']} · Qty {s['qty']}",
                          "link": "/app/dashboard?movers=intraday"})
    return items


# ---------------- Settings: the 5-year check ----------------
def check(uid, symbols: list) -> dict:
    """For each stock, each calendar year of the last 5: median daily move
    (true range %), median turnover (₹ crore) and the 5-year beta vs Nifty."""
    k = _kite(uid)
    if k is None:
        return {"error": "Connect Zerodha to run the 5-year check."}
    end = mh.now_ist()
    start = end - datetime.timedelta(days=5 * 365 + 30)

    def daily(tok):
        rows, s = [], start
        while s < end:
            e = min(s + datetime.timedelta(days=1900), end)
            rows += k.historical_data(tok, s, e, "day") or []
            time.sleep(0.34)
            s = e + datetime.timedelta(days=1)
        return rows

    try:
        nd = daily(kc.get_token("NIFTY 50"))
    except Exception as e:
        return {"error": f"Zerodha price history not available ({str(e)[:80]})."}
    nret = {r["date"].date(): r["close"] / p["close"] - 1 for p, r in zip(nd, nd[1:])}
    out = []
    for sym in list(dict.fromkeys(s.strip().upper() for s in symbols if s.strip()))[:12]:
        tok = kc.get_token(sym)
        if not tok:
            out.append({"sym": sym, "error": "unknown symbol"})
            continue
        try:
            d = daily(tok)
        except Exception as e:
            out.append({"sym": sym, "error": str(e)[:60]})
            continue
        years, xs, ys = {}, [], []
        for p, r in zip(d, d[1:]):
            tr = max(r["high"] - r["low"], abs(r["high"] - p["close"]), abs(r["low"] - p["close"])) / r["close"] * 100
            y = years.setdefault(r["date"].year, {"move": [], "to": []})
            y["move"].append(tr)
            y["to"].append(r["close"] * r["volume"] / 1e7)
            nr = nret.get(r["date"].date())
            if nr is not None:
                xs.append(nr)
                ys.append(r["close"] / p["close"] - 1)
        med = lambda L: sorted(L)[len(L) // 2] if L else None
        beta = None
        if len(xs) > 200:
            mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
            vx = sum((x - mx) ** 2 for x in xs)
            beta = round(sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / vx, 2) if vx else None
        yr = [{"year": y, "move": round(med(v["move"]), 2), "turnover": round(med(v["to"]))}
              for y, v in sorted(years.items()) if len(v["move"]) >= 60]      # skip a part-year at the start
        ok = bool(beta and beta >= 1.0 and yr and all(x["move"] >= 2.0 for x in yr) and yr[-1]["turnover"] >= 200)
        out.append({"sym": sym, "beta": beta, "years": yr, "passes": ok})
    return {"rows": out, "rule": "Passes = beta 1.0 or more, daily move 2% or more in every year, ₹200 cr+ traded a day now."}

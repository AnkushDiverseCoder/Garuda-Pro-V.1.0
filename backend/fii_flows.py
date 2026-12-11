"""
fii_flows.py — FII / DII / Pro / Retail positioning from NSE's free public files.

Two sources, both published by NSE every trading day:
  * cash market  — api/fiidiiTradeReact: FII and DII bought / sold / net (Rs crore),
                   TODAY only. NSE keeps no history there, so we save each day's
                   figure to fii_dii_history.json and the trend fills up over time.
  * derivatives  — archive fao_participant_oi_DDMMYYYY.csv (open positions) and
                   fao_participant_vol_DDMMYYYY.csv (that day's trading), split by
                   participant: Client, DII, FII, Pro. These files ARE archived,
                   so the last 20 days are read straight away.

NSE does not publish HNI separately: "Client" is retail AND HNI together, so the
page calls it "Retail & HNI".

The "view" per participant is a simple, written-down rule (see _view) — not a
forecast. Every number on the page comes from NSE's files; nothing is assumed.
"""

import csv
import io
import json
import time
import datetime
from pathlib import Path

import config
import secure_store
import market_hours as mh
import nse_client as nse

_OI_URL = "https://nsearchives.nseindia.com/content/nsccl/fao_participant_oi_{d}.csv"
_VOL_URL = "https://nsearchives.nseindia.com/content/nsccl/fao_participant_vol_{d}.csv"
_CASH_URL = "https://www.nseindia.com/api/fiidiiTradeReact"

_DISK = Path(config.data_path("participant_oi.json"))      # date -> {oi, vol} (past days never change)
_CASH_HIST = Path(config.data_path("fii_dii_history.json"))  # date -> {fii, dii}
_KEEP_DAYS = 600          # ~2.5 years of trading days on disk (about 1 MB)
EARLIEST = datetime.date(2020, 1, 1)   # how far back the date picker may go

PARTIES = [("FII", "FII", "Foreign investors"),
           ("DII", "DII", "Mutual funds, insurers, banks"),
           ("Pro", "Pro", "Brokers trading their own money"),
           ("Client", "Retail & HNI", "Individual traders, small and big")]

_COLS = ["fut_idx_long", "fut_idx_short", "fut_stk_long", "fut_stk_short",
         "opt_idx_call_long", "opt_idx_put_long", "opt_idx_call_short", "opt_idx_put_short",
         "opt_stk_call_long", "opt_stk_put_long", "opt_stk_call_short", "opt_stk_put_short",
         "total_long", "total_short"]

_mem: dict = {}


# ---------- disk ----------
def _read(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default
    except Exception:
        return default


def _write(path: Path, data) -> None:
    try:
        secure_store.write_text_atomic(path, json.dumps(data, separators=(",", ":")))
    except Exception:
        pass


# ---------- parsing ----------
def _parse(text: str) -> dict | None:
    """CSV → {"Client": {col: int}, "DII": …, "FII": …, "Pro": …, "TOTAL": …}"""
    out = {}
    for row in csv.reader(io.StringIO(text)):
        if not row or not row[0].strip():
            continue
        name = row[0].strip()
        if name not in ("Client", "DII", "FII", "Pro", "TOTAL"):
            continue
        try:
            vals = [int(float(x.strip() or 0)) for x in row[1:15]]
        except ValueError:
            continue
        if len(vals) == 14:
            out[name] = dict(zip(_COLS, vals))
    return out if len(out) >= 4 else None


def _trading_days(n: int, end: datetime.date | None = None) -> list[datetime.date]:
    d = end or mh.now_ist().date()
    days = []
    while len(days) < n:
        if d.weekday() < 5:
            days.append(d)
        d -= datetime.timedelta(days=1)
    return days


def _load_days(n: int = 22, end: datetime.date | None = None) -> list[dict]:
    """The n published trading days up to `end` (default today), newest first:
    [{date, oi, vol}]. Past days never change, so they are kept on disk."""
    key_mem = (end or "latest", n)
    hit = _mem.get(key_mem)
    if hit and (end or time.time() - hit[0] < 900):
        return hit[1]
    disk = _read(_DISK, {})
    today = mh.now_ist().date()
    changed = False
    days = []
    for d in _trading_days(n + 8, end):     # extra room for holidays
        key = d.isoformat()
        rec = disk.get(key)
        if rec is None:
            ds = d.strftime("%d%m%Y")
            st, txt = nse.fetch_text(_OI_URL.format(d=ds))
            oi = _parse(txt) if st == 200 else None
            if oi:
                st2, txt2 = nse.fetch_text(_VOL_URL.format(d=ds))
                rec = {"oi": oi, "vol": _parse(txt2) if st2 == 200 else None}
                disk[key] = rec
                changed = True
            elif st == 404 and (today - d).days >= 3:
                disk[key] = rec = {"holiday": True}   # old day with no file: a holiday
                changed = True
            time.sleep(0.15)
        if rec and rec.get("oi"):
            days.append({"date": key, **rec})
        if len(days) >= n:
            break
    if changed:
        keep = sorted(disk)[-_KEEP_DAYS:]
        _write(_DISK, {k: disk[k] for k in keep})
    if days:
        if len(_mem) > 40:                   # keep the memory small
            _mem.clear()
        _mem[key_mem] = (time.time(), days)
    return days


# ---------- the view rule ----------
def _pct(a: int, b: int):
    return round(a / (a + b) * 100, 1) if (a + b) else None


def _view(oi: dict, prev: dict | None) -> dict:
    """
    Futures: share of INDEX-futures positions that are buys (long %).
    Options: share of INDEX-option positions that gain if the market rises
             (calls bought + puts sold) out of all index-option positions.
    Score = 60% futures + 40% options (0–100).
      Bullish ≥ 55 · Bearish ≤ 45 · Neutral between.
      "Hedged" when futures and options point opposite ways by a wide gap
      (one ≥ 55 and the other ≤ 35): buying the market but insuring it heavily.
    """
    fut = _pct(oi["fut_idx_long"], oi["fut_idx_short"])
    bull = oi["opt_idx_call_long"] + oi["opt_idx_put_short"]
    bear = oi["opt_idx_put_long"] + oi["opt_idx_call_short"]
    opt = _pct(bull, bear)
    score = round(0.6 * (fut or 50) + 0.4 * (opt or 50), 1)
    if (fut or 50) >= 55 and (opt or 50) <= 35 or (fut or 50) <= 45 and (opt or 50) >= 65:
        mood = "Hedged"
    elif score >= 55:
        mood = "Bullish"
    elif score <= 45:
        mood = "Bearish"
    else:
        mood = "Neutral"
    strength = "Strong" if abs(score - 50) >= 20 else "Mild" if abs(score - 50) >= 8 else ""
    out = {"fut_long_pct": fut, "opt_bull_pct": opt, "score": score, "mood": mood, "strength": strength,
           "fut_net": oi["fut_idx_long"] - oi["fut_idx_short"]}
    if prev:
        pf = _pct(prev["fut_idx_long"], prev["fut_idx_short"])
        out["fut_long_pct_chg"] = round((fut or 0) - (pf or 0), 1) if pf is not None else None
        out["fut_long_added"] = oi["fut_idx_long"] - prev["fut_idx_long"]
        out["fut_short_added"] = oi["fut_idx_short"] - prev["fut_idx_short"]
    out["reason"] = _reason(out)
    return out


def _reason(v: dict) -> str:
    fut, opt = v["fut_long_pct"], v["opt_bull_pct"]
    if fut is None:
        return "No index futures positions."
    side = "buys" if fut >= 50 else "sells"
    share = fut if fut >= 50 else round(100 - fut, 1)
    txt = f"{share:.0f}% of index futures are {side}"
    if v["mood"] == "Hedged":
        txt += ", but options lean the other way (insurance)"
    elif opt is not None:
        txt += f"; options {opt:.0f}% on the rising side"
    la, sa = v.get("fut_long_added"), v.get("fut_short_added")
    if la is not None and sa is not None and (la or sa):
        if la > 0 and la >= 2 * max(sa, 0):
            txt += ". Added buys today"
        elif sa > 0 and sa >= 2 * max(la, 0):
            txt += ". Added sells today"
        elif la < 0 and sa < 0:
            txt += ". Cut positions today"
        elif la > 0 and sa > 0:
            txt += ". Added on both sides today"
    return txt + "."


def _headline(views: dict) -> str:
    f, c = views.get("FII"), views.get("Client")
    if not f or not c:
        return ""
    fb, cb = f["mood"], c["mood"]
    if fb == "Bearish" and cb == "Bullish":
        return ("Big foreign money is betting on a fall while retail is betting on a rise. "
                "Many traders give the bigger, better-informed FII side more weight — be careful with fresh buys.")
    if fb == "Bullish" and cb == "Bearish":
        return ("Foreign money is buying while retail is selling — the stronger hands are on the rising side. "
                "Dips may get bought.")
    if fb == cb == "Bullish":
        return "Foreign money and retail are both on the buying side — the mood is positive, but a crowded trade can turn fast."
    if fb == cb == "Bearish":
        return "Foreign money and retail are both on the selling side — the mood is weak; wait for strength before buying."
    return f"FII are {fb.lower()} and Retail & HNI are {cb.lower()} — no strong agreement; trade smaller and follow the price."


def _block(oi: dict, prev: dict | None) -> dict:
    """Long / short / net for each instrument, with change from the day before."""
    pairs = {
        "Index futures": ("fut_idx_long", "fut_idx_short"),
        "Stock futures": ("fut_stk_long", "fut_stk_short"),
        "Index calls": ("opt_idx_call_long", "opt_idx_call_short"),
        "Index puts": ("opt_idx_put_long", "opt_idx_put_short"),
        "Stock calls": ("opt_stk_call_long", "opt_stk_call_short"),
        "Stock puts": ("opt_stk_put_long", "opt_stk_put_short"),
        "Total": ("total_long", "total_short"),
    }
    rows = []
    for label, (l, s) in pairs.items():
        r = {"label": label, "long": oi[l], "short": oi[s], "net": oi[l] - oi[s]}
        if prev:
            r.update(long_chg=oi[l] - prev[l], short_chg=oi[s] - prev[s],
                     net_chg=(oi[l] - oi[s]) - (prev[l] - prev[s]))
        rows.append(r)
    return rows


# ---------- cash market ----------
def _cash_today() -> dict | None:
    data = nse._cached("fiidii-cash", 600, lambda: nse._fetch(_CASH_URL))
    if not isinstance(data, list) or not data:
        return None
    out = {"date": ""}
    for row in data:
        cat = (row.get("category") or "").upper()
        e = {"buy": nse._num(row.get("buyValue")), "sell": nse._num(row.get("sellValue")),
             "net": nse._num(row.get("netValue"))}
        out["date"] = row.get("date") or out["date"]
        if cat.startswith("FII"):
            out["fii"] = e
        elif cat.startswith("DII"):
            out["dii"] = e
    if "fii" not in out and "dii" not in out:
        return None
    try:   # remember it — NSE keeps only today's figure
        key = datetime.datetime.strptime(out["date"], "%d-%b-%Y").date().isoformat()
        hist = _read(_CASH_HIST, {})
        if hist.get(key) != {"fii": out.get("fii"), "dii": out.get("dii")}:
            hist[key] = {"fii": out.get("fii"), "dii": out.get("dii")}
            keep = sorted(hist)[-400:]
            _write(_CASH_HIST, {k: hist[k] for k in keep})
        out["iso"] = key
    except Exception:
        pass
    return out


# ---------- public ----------
def _cash_on(iso: str) -> dict | None:
    """A past day's cash figure from Garuda's own record (NSE keeps only today's)."""
    row = _read(_CASH_HIST, {}).get(iso)
    if not row:
        return None
    try:
        label = datetime.date.fromisoformat(iso).strftime("%d-%b-%Y")
    except ValueError:
        label = iso
    return {"date": label, "iso": iso, "fii": row.get("fii"), "dii": row.get("dii")}


def overview(date: str = "") -> dict:
    """Everything for the page. `date` (YYYY-MM-DD) = show that day; empty = latest.
    A weekend / holiday shows the trading day before it (and says so)."""
    today = mh.now_ist().date()
    end = None
    if date:
        try:
            end = datetime.date.fromisoformat(date)
        except ValueError:
            return {"error": "That date is not valid."}
        if end > today:
            return {"error": "That date is in the future."}
        if end < EARLIEST:
            return {"error": f"Dates before {EARLIEST.strftime('%d %b %Y')} are not offered."}
        if end == today:
            end = None
    cash_live = _cash_today()          # also keeps the daily record going
    days = _load_days(20, end)
    if end and not days:
        return {"error": "NSE has no F&O files for that date or the days before it."}
    if end:
        cash = _cash_on(days[0]["date"]) if days else None
    else:
        cash = cash_live
    if not days and not cash:
        return {"error": "Could not reach NSE right now. Please try again in a few minutes."}
    res = {"cash": cash, "parties": [], "headline": "", "as_of": "", "trend": [], "cash_trend": [],
           "notes": ["NSE does not publish HNI separately — 'Retail & HNI' is NSE's 'Client' group."],
           "requested": date or "", "latest": end is None, "earliest": EARLIEST.isoformat(),
           "today": today.isoformat()}
    if days:
        cur, prev = days[0], (days[1] if len(days) > 1 else None)
        res["as_of"] = cur["date"]
        res["prev_date"] = prev["date"] if prev else ""
        views = {}
        for key, label, who in PARTIES:
            oi = cur["oi"][key]
            p_oi = prev["oi"][key] if prev else None
            v = _view(oi, p_oi)
            views[key] = v
            vol = (cur.get("vol") or {}).get(key)
            res["parties"].append({"key": key, "label": label, "who": who, "view": v,
                                   "oi": _block(oi, p_oi),
                                   "vol": _block(vol, None) if vol else None})
        res["headline"] = _headline(views)
        for d in reversed(days):
            row = {"date": d["date"]}
            for key, label, _ in PARTIES:
                oi = d["oi"][key]
                row[key] = {"fut_long_pct": _pct(oi["fut_idx_long"], oi["fut_idx_short"]),
                            "fut_net": oi["fut_idx_long"] - oi["fut_idx_short"]}
            res["trend"].append(row)
    hist = _read(_CASH_HIST, {})
    upto = res["as_of"] or today.isoformat()
    res["cash_trend"] = [{"date": k, **hist[k]} for k in sorted(hist) if k <= upto][-30:]
    res["cash_since"] = min(hist) if hist else ""
    return res

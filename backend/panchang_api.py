"""
panchang_api.py — Panchang endpoints for Garuda Pro (owner approved plan A–D,
12 Dec 2026).

The maths is panchang.py, copied unchanged from Garuda Investment (the version
with the 18-Nov-2026 three-day tithi date fix). The first four endpoints are
the old app's, unchanged; /month and /brief are new for the Pro calendar and
the Dashboard strip.

    GET /api/panchang/locations
    GET /api/panchang/today?date=&place=
    GET /api/panchang/list?kind=amavasya|trayodashi|panchak&year=&place=
    GET /api/panchang/spotlight?kind=…&place=
    GET /api/panchang/month?ym=YYYY-MM&place=     one cell per day for the calendar
    GET /api/panchang/brief?place=                 the Dashboard / scanner strip

Errors come back as {"error": …} with HTTP 200, like every Garuda endpoint.
"""

import datetime

from fastapi import APIRouter

import market_hours as mh
import panchang

router = APIRouter()
_IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))

# The owner's own NIFTY study (18 Nov 2026, daily candles 2015–2026,
# Downloads/data/Panchang_Days_NIFTY_Backtest.xlsx). Shown as a plain fact
# beside the Panchang — never as a trade signal.
MARKET_STUDY = {
    "source": "Your NIFTY study, daily candles 2015–2026",
    "normal_green": 46.9,
    "panchak": {"green": 42.1, "days": 570, "avg_pct": -0.08, "real": True,
                "text": "Nifty closed green on 42% of Panchak days, against 47% on normal days — a real difference in 11 years of data."},
    "trayodashi": {"green": 41.1, "real": None,
                   "text": "Nifty closed green on 41% of Trayodashi days, against 47% normally — maybe weaker, but not certain."},
    "amavasya": {"green": 52.5, "real": False,
                 "text": "Nifty closed green on 52% of Amavasya days — no real difference from normal days."},
}

_month_cache: dict = {}


def _today():
    return datetime.datetime.now(_IST).date()


@router.get("/api/panchang/locations")
def panchang_locations():
    return {"locations": panchang.locations()}


@router.get("/api/panchang/today")
def panchang_today(date: str = "", place: str = "Mumbai"):
    try:
        dt = datetime.date.fromisoformat(date) if date else None
        lat, lon = panchang.place_coords(place)
        out = panchang.panchang(dt, lat, lon)
        out["place"] = place
        return out
    except Exception as e:
        return {"error": f"Could not compute the panchang: {e}"}


@router.get("/api/panchang/list")
def panchang_list(kind: str, year: int = 0, place: str = "Mumbai"):
    yr = year or _today().year
    lat, lon = panchang.place_coords(place)
    try:
        if kind == "amavasya":
            data = panchang.amavasya(yr, lat, lon)
        elif kind == "trayodashi":
            data = panchang.trayodashi(yr, lat, lon)
        elif kind == "panchak":
            data = panchang.panchak(yr)   # nakshatra-based, same across India
        else:
            return {"error": "Unknown list."}
        return {"kind": kind, "year": yr, "place": place, "items": data, "study": MARKET_STUDY.get(kind)}
    except Exception as e:
        return {"error": f"Could not compute {kind}: {e}"}


@router.get("/api/panchang/spotlight")
def panchang_spotlight(kind: str, place: str = "Mumbai"):
    """The period running now, the next one, and whether each is in market hours."""
    if kind not in ("panchak", "amavasya", "trayodashi"):
        return {"error": "Unknown list."}
    try:
        lat, lon = panchang.place_coords(place)
        return {**panchang.spotlight(kind, lat, lon), "place": place, "study": MARKET_STUDY.get(kind)}
    except Exception as e:
        return {"error": f"Could not compute {kind}: {e}"}


def _market_day(d: datetime.date) -> dict:
    if d.weekday() >= 5:
        return {"open": False, "why": "Weekend"}
    hol = mh.nse_holiday(d)
    if hol:
        return {"open": False, "why": f"NSE holiday — {hol}"}
    if not mh.holidays_known(d.year):
        return {"open": True, "why": "", "unknown": True}
    return {"open": True, "why": ""}


@router.get("/api/panchang/month")
def panchang_month(ym: str = "", place: str = "Mumbai"):
    """One cell per day: sunrise tithi (with its 1–30 number for the moon
    drawing), nakshatra, festivals, the Amavasya / Trayodashi dates from the
    exact year lists, Panchak periods touching the day (and whether during
    market hours), and whether NSE is open."""
    try:
        y, m = (int(x) for x in (ym or _today().isoformat()[:7]).split("-"))
        key = (y, m, place, _today().isoformat())
        if key in _month_cache:
            return _month_cache[key]
        lat, lon = panchang.place_coords(place)
        ama = {r["date"] for r in panchang.amavasya(y, lat, lon)}
        tra = {r["date"]: r["paksha"] for r in panchang.trayodashi(y, lat, lon)}
        # Purnima / Ekadashi by the exact tithi too (a tithi can pass between two
        # sunrises and never show as the sunrise tithi)
        pur = {r["date"] for r in panchang._tithi_events(y, 14, lat, lon)}
        eka = {r["date"] for r in panchang._tithi_events(y, 10, lat, lon) + panchang._tithi_events(y, 25, lat, lon)}
        pk = []
        for yy in (y - 1, y, y + 1):
            pk += panchang._events("panchak", yy, lat, lon)
        first = datetime.date(y, m, 1)
        nxt = (first + datetime.timedelta(days=32)).replace(day=1)
        days = []
        d = first
        while d < nxt:
            p = panchang.panchang(d, lat, lon)
            t = p["tithi"]
            idx = panchang.TITHIS.index(t["name"])
            no = 30 if t["name"] == "Amavasya" else (idx + 1 if t["paksha"] == "Shukla" else idx + 16)
            day0 = datetime.datetime.combine(d, datetime.time())
            day1 = day0 + datetime.timedelta(days=1)
            pan = None
            for ev in pk:
                if ev["_s"] < day1 and ev["_e"] > day0:
                    ov = panchang.market_overlap(max(ev["_s"], day0), min(ev["_e"], day1 - datetime.timedelta(minutes=1)))
                    row = (ov["days"] or [{}])[0]
                    pan = {"label": ev["label"], "starts": panchang._fmt(ev["_s"]), "ends": panchang._fmt(ev["_e"]),
                           "in_market": ov["in_market"], "window": row.get("window", "")}
                    break
            iso = d.isoformat()
            days.append({
                "date": iso, "day": d.day, "weekday": d.strftime("%a"),
                "tithi": t["name"], "paksha": t["paksha"], "tithi_no": no, "tithi_ends": t["ends"],
                "nakshatra": p["nakshatra"]["name"], "festivals": p["festivals"],
                "amavasya": iso in ama, "purnima": iso in pur,
                "trayodashi": tra.get(iso), "ekadashi": iso in eka,
                "panchak": pan, "market": _market_day(d), "today": iso == _today().isoformat(),
                "rahu_kaal": p.get("rahu_kaal"),
            })
            d += datetime.timedelta(days=1)
        out = {"ym": f"{y:04d}-{m:02d}", "place": place, "days": days, "study": MARKET_STUDY}
        _month_cache[key] = out
        return out
    except Exception as e:
        return {"error": f"Could not compute the month: {e}"}


@router.get("/api/panchang/brief")
def panchang_brief(place: str = "Mumbai"):
    """Today in one line for the Dashboard and the scanners: tithi, nakshatra,
    Rahu Kaal, which special period is running now (with the market study),
    and the next one coming."""
    try:
        lat, lon = panchang.place_coords(place)
        p = panchang.panchang(None, lat, lon)
        now, nxt = [], None
        for kind in ("panchak", "amavasya", "trayodashi"):
            sp = panchang.spotlight(kind, lat, lon)
            if sp.get("current"):
                c = sp["current"]
                now.append({"kind": kind, "label": c["label"], "ends": c["ends"], "remaining": c.get("remaining"),
                            "in_market_now": c.get("running_in_market_now"), "study": MARKET_STUDY.get(kind)})
            n = sp.get("next")
            if n and (nxt is None or n["start_iso"] < nxt["start_iso"]):
                nxt = {"kind": kind, **{k: n[k] for k in ("label", "starts", "start_iso", "starts_in", "in_market")}}
        return {"place": place, "date": p["date"], "weekday": p["weekday"], "tithi": p["tithi"], "paksha": p["paksha"],
                "masa": p["masa"], "nakshatra": p["nakshatra"], "festivals": p["festivals"],
                "sunrise": p["sunrise"], "sunset": p["sunset"], "rahu_kaal": p.get("rahu_kaal"),
                "now": now, "next": nxt, "market": _market_day(datetime.date.fromisoformat(p["date"]))}
    except Exception as e:
        return {"error": f"Could not compute the panchang: {e}"}

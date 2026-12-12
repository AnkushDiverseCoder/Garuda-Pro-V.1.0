"""
market_hours.py — the single source of truth for NSE trading timings.

Rewritten for the framework that took effect on 3 August 2026:

  Non-F&O cash stocks      9:15 - 15:30   (unchanged)
  F&O-eligible cash stocks 9:15 - 15:15 continuous, then a Closing Auction
                           Session (CAS) 15:15 - 15:35
  F&O (index + stock)      9:15 - 15:40   (10 minutes longer than before)

CAS runs in four steps: 15:15-15:20 reference price (VWAP of 15:00-15:15),
15:20-15:25 market + limit orders, 15:25-15:30 limit only with a random close
between 15:28-15:30, 15:30-15:35 matching and the official closing price — which
is now the price where the MAXIMUM QUANTITY can trade, not a VWAP.

Two things follow that matter to this app:
  * a daily candle for an F&O stock is not final until the CAS result is out,
    so "today's candle is complete" must now mean AFTER the F&O close, not 15:30;
  * between 15:15 and 15:35 the cash/spot price is inside an auction, so a
    snapshot taken then is not a normal continuous-market price.

Everything here is in IST minutes-since-midnight. The production server runs
UTC, so always ask this module rather than reading the machine clock.
"""

import datetime

IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))

PRE_OPEN = 9 * 60          # 09:00  pre-open session begins
OPEN = 9 * 60 + 15         # 09:15  continuous trading begins
CAS_START = 15 * 60 + 15   # 15:15  F&O cash stocks stop continuous trading
CASH_CLOSE = 15 * 60 + 30  # 15:30  non-F&O cash stocks close
CAS_END = 15 * 60 + 35     # 15:35  auction matched, official close published
FNO_CLOSE = 15 * 60 + 40   # 15:40  index & stock F&O close

# A daily candle can only be treated as final once the F&O close has passed —
# by then both the CAS result and the derivatives settlement window are done.
DAILY_FINAL = FNO_CLOSE


def now_ist() -> datetime.datetime:
    """Market wall-clock as a naive datetime. Never use datetime.now() instead:
    the server runs UTC and would be 5h30m behind."""
    return datetime.datetime.now(IST).replace(tzinfo=None)


def today_ist() -> datetime.date:
    """The market's calendar date. Never use datetime.date.today() instead: the
    server runs UTC, so between midnight and 05:30 IST it is still reporting
    yesterday, and a Kite request built from it asks for the wrong day."""
    return now_ist().date()


def stamp(fmt: str = "%Y-%m-%d %H:%M:%S") -> str:
    """The wall-clock string a report shows as its "as of". Anything the user
    reads as a time comes from here, so a field called as_of_ist really is."""
    return now_ist().strftime(fmt)


def to_ist(d) -> datetime.datetime:
    """Normalise any date/datetime (Kite sends +05:30 aware stamps) to naive IST."""
    if not isinstance(d, datetime.datetime):
        return datetime.datetime.combine(d, datetime.time())
    return d.astimezone(IST).replace(tzinfo=None) if d.tzinfo else d


def minutes(t: datetime.datetime | None = None) -> int:
    t = t or now_ist()
    return t.hour * 60 + t.minute


# ---- NSE trading holidays (Equity + Equity Derivatives) ----------------------
# Weekday closures only. Source: NSE circular NSE/CMTR/71775 (12-Dec-2025) plus
# NSE/CMTR/72260 (12-Jan-2026), which added 15-Jan-2026 for the Maharashtra
# municipal elections. NSE publishes each new year's list around mid-December:
# ADD THE NEXT YEAR HERE when it is out. A year missing here is reported as
# "holidays not known" - never silently treated as all-open.
NSE_HOLIDAYS = {
    2026: {
        "2026-01-15": "Municipal Corporation Election, Maharashtra",
        "2026-01-26": "Republic Day",
        "2026-03-03": "Holi",
        "2026-03-26": "Shri Ram Navami",
        "2026-03-31": "Shri Mahavir Jayanti",
        "2026-04-03": "Good Friday",
        "2026-04-14": "Dr. Baba Saheb Ambedkar Jayanti",
        "2026-05-01": "Maharashtra Day",
        "2026-05-28": "Bakri Id",
        "2026-06-26": "Muharram",
        "2026-09-14": "Ganesh Chaturthi",
        "2026-10-02": "Mahatma Gandhi Jayanti",
        "2026-10-20": "Dussehra",
        "2026-11-10": "Diwali-Balipratipada",
        "2026-11-24": "Prakash Gurpurb Sri Guru Nanak Dev",
        "2026-12-25": "Christmas",
    },
}


def holidays_known(year: int) -> bool:
    return year in NSE_HOLIDAYS


def nse_holiday(d: datetime.date):
    """The holiday's name if NSE is shut for trading on this weekday, else None."""
    return NSE_HOLIDAYS.get(d.year, {}).get(d.isoformat())


def is_weekend(t: datetime.datetime | None = None) -> bool:
    return (t or now_ist()).weekday() >= 5


def phase(t: datetime.datetime | None = None) -> dict:
    """Which part of the trading day are we in right now?

    Returns {key, label, note} — `key` is stable for code, the other two are
    written for a person to read.
    """
    t = t or now_ist()
    m = minutes(t)
    if is_weekend(t):
        return {"key": "closed", "label": "Market closed",
                "note": "Weekend — the exchange is shut."}
    if m < PRE_OPEN:
        return {"key": "closed", "label": "Market closed",
                "note": "Pre-open starts at 9:00 AM."}
    if m < OPEN:
        return {"key": "preopen", "label": "Pre-open",
                "note": "Order collection; continuous trading starts at 9:15 AM."}
    if m < CAS_START:
        return {"key": "open", "label": "Market open",
                "note": "Normal continuous trading in cash and F&O."}
    if m < CASH_CLOSE:
        return {"key": "cas", "label": "Closing auction",
                "note": ("F&O stocks are in the closing auction (3:15-3:35); their spot "
                         "price is not a normal traded price. Other cash stocks trade "
                         "until 3:30. F&O runs until 3:40.")}
    if m < CAS_END:
        return {"key": "cas_match", "label": "Auction matching",
                "note": ("Cash market closed; the auction is being matched and the official "
                         "closing price decided. F&O still open until 3:40.")}
    if m < FNO_CLOSE:
        return {"key": "fno_only", "label": "F&O only",
                "note": ("Cash is closed and its official close is out. Only F&O trades, "
                         "until 3:40 — the window to adjust or hedge.")}
    return {"key": "closed", "label": "Market closed",
            "note": "F&O closed at 3:40 PM. Today's prices are final."}


def daily_candle_final(t: datetime.datetime | None = None) -> bool:
    """Is TODAY's daily candle finished and safe to compute levels from?"""
    t = t or now_ist()
    return (not is_weekend(t)) and minutes(t) >= DAILY_FINAL

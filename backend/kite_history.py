"""
kite_history.py — one place that knows how much history Kite will serve.

Kite caps the span of a SINGLE historical_data request, and the cap depends on
the candle size. Ask for more and it refuses the whole call with
"interval exceeds max limit: N days" — it does not quietly return a shorter
range, so whatever you were computing simply does not happen.

That cost us twice:

  * the Nifty-Gold Switch asked for 120 days of 5-minute candles against a
    100-day cap, and the 125-minute timeframe failed outright;
  * the 5 EMA scanner asks for 2600 days of daily candles against a 2000-day
    cap on its MONTHLY timeframe — and because that module swallows the
    exception and returns None, it failed SILENTLY: every stock came back
    empty and the page simply showed no setups.

So the caps live here, with one function that respects them by splitting a
long range into several requests rather than by asking for less. A caller can
name whatever span it actually needs and stop having to remember the table.
"""

import datetime
import time

import kite_client as kite

# Kite Connect's documented per-request history limits, in days.
MAX_DAYS = {
    "minute": 60,
    "3minute": 100,
    "5minute": 100,
    "10minute": 100,
    "15minute": 200,
    "30minute": 200,
    "60minute": 400,
    "day": 2000,
}

DEFAULT_CAP = 100          # unknown interval: assume the strictest common cap


def fetch(token, frm: datetime.date, to: datetime.date, interval: str,
          throttle: float = 0.25) -> list[dict]:
    """Candles for the whole range, in as many requests as the cap requires.

    Raises RuntimeError naming the symbol's token, the interval and the exact
    window that was refused. Callers that would rather have None can catch it —
    but they should say something to the user, because a silent empty result
    is indistinguishable from "the market gave no setups today"."""
    cap = MAX_DAYS.get(interval, DEFAULT_CAP)
    k = kite.get_kite()

    out, seen, start = [], set(), frm
    while start < to:
        # inclusive range, so cap-1 keeps the span at or under the limit
        end = min(to, start + datetime.timedelta(days=cap - 1))
        try:
            chunk = k.historical_data(token, start, end, interval)
        except Exception as e:
            raise RuntimeError(
                f"Kite refused {interval} candles for token {token} "
                f"({start} to {end}): {e}")
        for c in (chunk or []):
            if c["date"] not in seen:
                seen.add(c["date"])
                out.append(c)
        if throttle:
            time.sleep(throttle)
        start = end + datetime.timedelta(days=1)

    out.sort(key=lambda c: c["date"])
    return out


def fetch_days(token, days: int, interval: str, throttle: float = 0.25) -> list[dict]:
    """The same, expressed as 'the last N days'.

    The +1 on `to` keeps today's candle from falling outside a boundary, and
    the clock is IST because the server runs on UTC and would otherwise roll
    the date over at 05:30 local time."""
    now = datetime.datetime.utcnow() + datetime.timedelta(hours=5, minutes=30)
    to = now.date() + datetime.timedelta(days=1)
    return fetch(token, to - datetime.timedelta(days=days), to, interval, throttle)

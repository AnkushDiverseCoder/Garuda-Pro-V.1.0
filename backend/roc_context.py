"""roc_context.py — the 18-month cycle badge, in plain words.

WHAT THIS IS
    One fact, shown on the ETF desk and on Sector Rotation: where an index
    stands today compared with 18 months ago, and how unusual that is against
    its own past. Nothing more.

WHAT THIS IS NOT
    It is not an entry signal and it is not an exit signal, and that is a
    measured decision, not a cautious one. Tested over 2010-2026 across all
    ten sector indices, using it to time entries and exits beat simple
    buy-and-hold on only 2 of 10 - and one of those two only by being absent
    from a poor index. Used as a GATE it is worse still: the Stage-2 study of
    the ETF desk found a long-trend gate cut returns from 11.83% to 3.38%,
    because the cheapest units are bought exactly when the long picture looks
    worst. So this module returns words, never verdicts.

    Divergence was tested too and is deliberately absent. Across 444 new-high
    events, readings that "diverged" were followed by BETTER 12-month returns
    (+14.03%) than those that confirmed (+12.96%). It has no predictive power
    in this data, so it is not shown.

THE LEVELS ARE THE OWNER'S OWN, GENERALISED
    He used 45 on Nifty 50 and 85 on the midcap indices. Converted to each
    index's own history those are the 92.3rd and 94.0th percentiles - he had
    been picking the same percentile by feel and scaling the raw number to
    each index's volatility. So CAUTION here is the 93rd percentile of each
    index's own ROC-18 history, which reproduces his Nifty 45 as 46.

    Tables computed from daily closes 2010-01-04 to 2026-08-31 (182 monthly
    readings each). They are a slow-moving property of each index, but they
    should be re-derived every few years as new cycles complete - exactly the
    caveat the owner wrote in his own strategy note.
"""

ROC_MONTHS = 18

# index -> percentile breakpoints of its own ROC(18) history, in %.
# "93" is the CAUTION level. Indices absent from this table simply show no
# badge, which is the correct behaviour for one we have not measured.
TABLES = {
    "NIFTY 50":         {10: -3,  25: 3,   50: 15, 75: 27, 90: 40, 93: 46},
    "NIFTY BANK":       {10: -5,  25: 6,   50: 18, 75: 27, 90: 51, 93: 61},
    "NIFTY PSU BANK":   {10: -34, 25: -19, 50: 4,  75: 49, 90: 79, 93: 92},
    "NIFTY IT":         {10: -14, 25: -4,  50: 16, 75: 45, 90: 64, 93: 77},
    "NIFTY PHARMA":     {10: -16, 25: -4,  50: 17, 75: 45, 90: 67, 93: 71},
    "NIFTY AUTO":       {10: -15, 25: 9,   50: 25, 75: 40, 90: 69, 93: 78},
    "NIFTY FMCG":       {10: -1,  25: 8,   50: 20, 75: 33, 90: 46, 93: 49},
    "NIFTY METAL":      {10: -36, 25: -24, 50: 12, 75: 45, 90: 85, 93: 95},
    "NIFTY REALTY":     {10: -29, 25: -18, 50: 2,  75: 42, 90: 96, 93: 116},
    "NIFTY CPSE":       {10: -25, 25: -11, 50: 6,  75: 40, 90: 72, 93: 92},
    "NIFTY MIDCAP 100": {10: -12, 25: 1,   50: 18, 75: 48, 90: 71, 93: 77},
    "NIFTY MIDCAP 150": {10: -11, 25: 5,   50: 20, 75: 50, 90: 72, 93: 77},
    "NIFTY NEXT 50":    {10: -9,  25: 1,   50: 20, 75: 39, 90: 57, 93: 66},
}


def monthly_roc(candles, months=ROC_MONTHS):
    """ROC over `months` months: TODAY's close against the close `months` back.

    THE LIVE READING, deliberately. An earlier version dropped the month still
    in progress, which gave a value that only stepped once a month and never
    moved in between. That is the more conservative number, but it disagreed
    with the owner's own TradingView chart - on 31 Aug 2026 the app said 3.7%
    while his screen said 8.84%, because his includes the running month and
    the app did not. Two screens answering one question with two numbers is
    worse than either number alone, so the app now matches the chart.

    This is NOT repainting: on any past day the figure is exactly what a person
    could have seen that day, and history never rewrites itself. It simply
    moves a little each day until the month ends - measured on Nifty, an
    average swing of 6.67 points within a month. That is fine for a background
    reading and is precisely why this module never returns a trade signal.

    Returns None when there is not enough history.
    """
    if not candles:
        return None
    closes = {}
    order = []
    for c in candles:
        d = c["date"] if isinstance(c["date"], str) else str(c["date"])[:10]
        key = d[:7]
        if key not in closes:
            order.append(key)
        closes[key] = float(c["close"])
    if len(order) < months + 1:
        return None
    now, then = closes[order[-1]], closes[order[-1 - months]]
    if then <= 0:
        return None
    return (now / then - 1.0) * 100.0, order[-1]


def _percentile_of(table, value):
    """Roughly where `value` sits in that index's own history, 1-99.

    Below the lowest breakpoint the honest answer is simply "in the bottom
    tenth" - the first version scaled two negative numbers against each other
    and produced 133, i.e. "lower than this 133 times out of every 100", which
    is not a sentence about the world. Clamped at both ends now."""
    pts = sorted(table.items())             # [(10,-3),(25,3),...]
    if value <= pts[0][1]:
        return 5                            # bottom tenth; we hold no finer data
    for (p1, v1), (p2, v2) in zip(pts, pts[1:]):
        if v1 <= value <= v2:
            span = (v2 - v1) or 1
            return max(1, min(99, int(p1 + (p2 - p1) * (value - v1) / span)))
    return 97


def describe(index_name, candles):
    """The badge, in words a child could read. None when we cannot say."""
    table = TABLES.get(index_name)
    if not table:
        return None
    got = monthly_roc(candles)
    if not got:
        return None
    roc, month = got
    caution = table[93]
    pct = _percentile_of(table, roc)

    up = roc >= 0
    size = abs(roc)
    stretched = roc >= caution

    # --- the headline, in plain words
    if not up:
        head = f"Lower than it was 18 months ago, by {size:.0f}%"
    else:
        head = f"Higher than it was 18 months ago, by {size:.0f}%"

    # --- how unusual, said as a count out of 100
    if stretched:
        note = (f"This is a very big rise. Out of every 100 times in the past, "
                f"only about {max(1, 100 - pct)} were bigger than this.")
        tone = "stretched"
    elif up and pct >= 75:
        note = (f"This is a bigger rise than usual. Out of every 100 times in "
                f"the past, about {pct} were smaller than this.")
        tone = "strong"
    elif up:
        note = (f"This is a normal rise. Out of every 100 times in the past, "
                f"about {pct} were smaller than this.")
        tone = "normal"
    else:
        note = (f"Out of every 100 times in the past, about {pct} were lower "
                f"than this.")
        tone = "down"

    return {
        "roc": round(roc, 1), "pct": pct, "caution": caution,
        "as_of_month": month, "tone": tone, "stretched": stretched,
        "head": head, "note": note,
        "short": (f"{'Up' if up else 'Down'} {size:.0f}% in 18 months"
                  + (" — very big" if stretched else "")),
    }

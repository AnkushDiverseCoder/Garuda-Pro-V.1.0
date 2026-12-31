"""
scan_ledger.py — Admin Scan Analysis (owner, 11 Dec 2026, Part B).

Pick a month or any date range (and optionally Buying/Selling, instrument,
team member) and get every saved option scan in it:
  • `select()`  the full reports, for the all-in-one designed PDF (built in
                the browser from the same Pro layout as the screen)
  • `workbook()` an Excel ledger: one row per scan with every figure the
                report states, plus a summary sheet — for the hit-ratio work.
Reads Scan History only; changes nothing.
"""

import io

import history

SIDE = {"buying": "Buying", "selling": "Selling"}
RESULT = {"win": "Won", "loss": "Lost", "flat": "Flat", "no-trade": "No trade", "unchecked": "Not checkable",
          "no-data": "No price data", "pending": "Waiting"}
INSTR = {"NIFTY": "Nifty50", "BANKNIFTY": "BankNifty", "SENSEX": "Sensex", "STOCK": "Stock"}


def select(start: str, end: str, side: str = "", target: str = "", member_id: str = "") -> list[dict]:
    """Saved option scans from `start` to `end` (YYYY-MM-DD, both included),
    oldest first, with the full report and layout data."""
    out = []
    for r in history._read():
        m = r.get("meta") or {}
        day = (r.get("created_at") or "")[:10]
        if not m.get("side") or not (start <= day <= end):
            continue
        if side and m.get("side") != side:
            continue
        if target and m.get("target") != target:
            continue
        if member_id and r.get("user_id") != member_id:
            continue
        out.append(r)
    out.sort(key=lambda r: r.get("created_at", ""))
    return out


def _f(v):
    try:
        return float(v) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


def row(r: dict, names: dict) -> dict:
    m = r.get("meta") or {}
    card = m.get("card") or {}
    ch = m.get("chart") or {}
    t = card.get("trade") or {}
    probs = {**(m.get("probs") or {}), **(card.get("probabilities") or {})}
    legs = " + ".join(
        f"{l.get('action', '')} {int(l['strike']) if _f(l.get('strike')) else l.get('strike', '')} {l.get('option_type') or ''}".strip()
        for l in t.get("legs") or [])
    created = r.get("created_at") or ""
    return {
        "Date": created[:10], "Time": created[11:16],
        "Run by": names.get(r.get("user_id"), r.get("user_id") or ""),
        "Scan": SIDE.get(m.get("side"), ""), "Instrument": r.get("title") or INSTR.get(m.get("target"), ""),
        "Spot": _f(m.get("spot") or ch.get("spot")), "Change %": _f(ch.get("change_pct")),
        "Gap %": _f(ch.get("gap_pct")), "India VIX": _f(ch.get("vix")),
        "Expiry": ch.get("expiry") or m.get("expiry") or "", "Days left": _f(ch.get("dte")),
        "Decision": card.get("decision") or m.get("decision") or "",
        "Call %": _f(probs.get("call")), "Put %": _f(probs.get("put")), "Straddle %": _f(probs.get("straddle")),
        "Filters passed": (f"{card.get('filters_passed')}/{card.get('filters_total')}"
                           if card.get("filters_total") else ""),
        "Legs": legs, "Entry": _f(t.get("entry_premium")), "Stop loss": _f(t.get("stop_loss")),
        "Target": _f(t.get("target")), "Quantity": _f(t.get("quantity")),
        "Risk ₹": _f(t.get("risk_inr") if m.get("side") == "buying" else (t.get("max_loss") or t.get("risk_inr"))),
        "Reward ₹": _f(t.get("reward_inr") if m.get("side") == "buying" else (t.get("max_profit") or t.get("reward_inr"))),
        "Reward ÷ risk": _f(t.get("reward_risk")), "Time exit": t.get("time_exit") or "",
        "Invalidation": t.get("invalidation") or "", "Why": card.get("headline") or "",
        "Result": RESULT.get((m.get("result") or {}).get("status"), "Not checked yet"),
        "How it ended": (m.get("result") or {}).get("how") or "",
        "Exit time": (m.get("result") or {}).get("exit_time") or "",
        "Exit price": _f((m.get("result") or {}).get("exit")),
        "P&L points": _f((m.get("result") or {}).get("points")),
        "P&L ₹": _f((m.get("result") or {}).get("pnl_inr")),
        "Without safety exit": ((m.get("result") or {}).get("plain") or {}).get("how") or "",
        "Without safety exit ₹": _f(((m.get("result") or {}).get("plain") or {}).get("pnl_inr")),
        "Report id": r.get("id"),
    }


def _safety(rows: list[dict]) -> dict | None:
    """Does the safety exit (spot invalidation) save money? Every checked trade counted both ways."""
    done = [x for x in rows if x["Result"] in ("Won", "Lost", "Flat")]
    fired = [x for x in done if x["How it ended"] == "Invalidation exit"]
    both = [x for x in fired if x["Without safety exit ₹"] is not None]
    if not both:
        return None
    used = [x for x in done if x not in fired] + both
    alt = lambda x: x["Without safety exit ₹"] if x in both else (x["P&L ₹"] or 0)
    diff = [(x["P&L ₹"] or 0) - x["Without safety exit ₹"] for x in both]
    return {"trades": len(used), "fired": len(both), "missing": len(fired) - len(both),
            "with": round(sum(x["P&L ₹"] or 0 for x in used)), "without": round(sum(alt(x) for x in used)),
            "saved": sum(1 for d in diff if d > 0), "cost": sum(1 for d in diff if d < 0)}


def summary(rows: list[dict]) -> dict:
    trades = [x for x in rows if x["Decision"] and "NO TRADE" not in x["Decision"]]
    won = [x for x in rows if x["Result"] == "Won"]
    lost = [x for x in rows if x["Result"] == "Lost"]
    gain = sum(x["P&L ₹"] or 0 for x in won)
    pain = -sum(x["P&L ₹"] or 0 for x in lost)

    def group(key):
        g = {}
        for x in rows:
            e = g.setdefault(x[key] or "—", {"scans": 0, "trades": 0, "won": 0, "lost": 0, "net": 0})
            e["scans"] += 1
            if x in trades:
                e["trades"] += 1
            e["won"] += x["Result"] == "Won"
            e["lost"] += x["Result"] == "Lost"
            e["net"] += x["P&L ₹"] or 0
        for e in g.values():
            n = e["won"] + e["lost"]
            e["hit"] = round(100 * e["won"] / n) if n else None
        return g
    by_instr, by_dec = {}, {}
    for x in rows:
        by_instr[x["Instrument"]] = by_instr.get(x["Instrument"], 0) + 1
        d = x["Decision"] or "—"
        by_dec[d] = by_dec.get(d, 0) + 1
    n = len(won) + len(lost)
    return {"scans": len(rows), "trades": len(trades), "no_trade": len(rows) - len(trades),
            "by_instrument": by_instr, "by_decision": by_dec,
            "won": len(won), "lost": len(lost),
            "checked": sum(1 for x in trades if x["Result"] in ("Won", "Lost", "Flat")),
            "unchecked": sum(1 for x in trades if x["Result"] not in ("Won", "Lost", "Flat")),
            "hit_ratio": round(100 * len(won) / n) if n else None,
            "net_inr": round(gain - pain), "gross_win": round(gain), "gross_loss": round(pain),
            "avg_win": round(gain / len(won)) if won else None, "avg_loss": round(pain / len(lost)) if lost else None,
            "win_loss_size": round((gain / len(won)) / (pain / len(lost)), 2) if won and lost and pain else None,
            "profit_factor": round(gain / pain, 2) if pain else None,
            "safety": _safety(rows),
            "by": {"instrument": group("Instrument"), "scan": group("Scan"), "decision": group("Decision"), "member": group("Run by")}}


def workbook(rows: list[dict], title: str) -> bytes:
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter

    ink, butter = PatternFill("solid", fgColor="1F1F1F"), PatternFill("solid", fgColor="FFF3C4")
    thin = Border(bottom=Side(style="thin", color="DDDDDD"))
    wb = Workbook()
    ws = wb.active
    ws.title = "Scans"
    cols = list(rows[0].keys()) if rows else list(row({"meta": {}}, {}).keys())
    ws.append([title])
    ws["A1"].font = Font(bold=True, size=14)
    ws.append([f"{len(rows)} scans · one row per scan, exactly as each report states it"])
    ws["A2"].font = Font(italic=True, color="777777")
    ws.append(cols)
    for c in range(1, len(cols) + 1):
        cell = ws.cell(row=3, column=c)
        cell.font, cell.fill = Font(bold=True, color="FFFFFF"), ink
        cell.alignment = Alignment(vertical="center", wrap_text=True)
    money = {"Risk ₹", "Reward ₹", "P&L ₹", "Without safety exit ₹"}
    for x in rows:
        ws.append([x[k] for k in cols])
        i = ws.max_row
        for c, k in enumerate(cols, 1):
            cell = ws.cell(row=i, column=c)
            cell.border = thin
            if k in money and cell.value is not None:
                cell.number_format = "₹#,##0"
            elif k in ("Spot", "Entry", "Stop loss", "Target") and cell.value is not None:
                cell.number_format = "#,##0.00"
            if k == "Result" and x[k] in ("Won", "Lost"):
                cell.font = Font(bold=True, color="1A7F37" if x[k] == "Won" else "C62828")
            if k == "Decision" and x[k] and "NO TRADE" not in x[k]:
                cell.fill, cell.font = butter, Font(bold=True)
    widths = {"Why": 60, "How it ended": 34, "Without safety exit": 20, "Without safety exit ₹": 16, "Result": 14, "Legs": 26, "Invalidation": 26, "Instrument": 14, "Run by": 14, "Decision": 16, "Report id": 14}
    for c, k in enumerate(cols, 1):
        ws.column_dimensions[get_column_letter(c)].width = widths.get(k, max(10, len(k) + 2))
    ws.freeze_panes = "C4"
    if rows:
        ws.auto_filter.ref = f"A3:{get_column_letter(len(cols))}{ws.max_row}"

    s = summary(rows)
    sm = wb.create_sheet("Summary")
    sm.append([title]); sm["A1"].font = Font(bold=True, size=14)
    sm.append([])
    for k, v in (("Scans", s["scans"]), ("Trades suggested", s["trades"]), ("No trade", s["no_trade"]),
                 ("Won", s["won"]), ("Lost", s["lost"]), ("Hit ratio %", s["hit_ratio"]),
                 ("Net P&L ₹ (before charges)", s["net_inr"]), ("Average win ₹", s["avg_win"]),
                 ("Average loss ₹", s["avg_loss"]), ("Profit factor", s["profit_factor"]),
                 ("Trades not checked", s["unchecked"])):
        sm.append([k, v])
    if s["safety"]:
        for k, v in (("Safety exit closed the trade", s["safety"]["fired"]), ("Net P&L ₹ with the safety exit", s["safety"]["with"]),
                     ("Net P&L ₹ without it", s["safety"]["without"]), ("Times it saved money", s["safety"]["saved"]),
                     ("Times it cost money", s["safety"]["cost"])):
            sm.append([k, v])
    sm.append([])
    for head, d in (("By instrument", s["by_instrument"]), ("By decision", s["by_decision"])):
        sm.append([head, "Scans"])
        for c in (1, 2):
            sm.cell(row=sm.max_row, column=c).font = Font(bold=True, color="FFFFFF")
            sm.cell(row=sm.max_row, column=c).fill = ink
        for k, v in sorted(d.items(), key=lambda kv: -kv[1]):
            sm.append([k, v])
        sm.append([])
    sm.column_dimensions["A"].width, sm.column_dimensions["B"].width = 28, 10
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()

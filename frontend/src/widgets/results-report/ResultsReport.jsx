import { cn } from '@/lib/utils'

const R = { win: 'Won', loss: 'Lost', flat: 'Flat', 'no-trade': 'No trade', unchecked: 'Not checkable', 'no-data': 'No price data', pending: 'Waiting' }
const rs = (v) => (v == null ? '—' : `${v < 0 ? '−' : v > 0 ? '+' : ''}₹${Math.abs(Math.round(v)).toLocaleString('en-IN')}`)
const fmt = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '')
const tone = (v) => (v > 0 ? 'text-success' : v < 0 ? 'text-danger' : '')

/* Result text + colour for one saved scan (shared by the list and the PDF). */
export function resultOf(item) {
  const r = item?.meta?.result
  return r ? { ...r, label: R[r.status] || r.status } : null
}

function Tile({ k, v, cls }) {
  return (
    <div className="rounded-xl border border-border px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{k}</p>
      <p className={cn('text-2xl font-bold tabular-nums', cls)}>{v ?? '—'}</p>
    </div>
  )
}

function Group({ title, rows }) {
  const list = Object.entries(rows || {}).sort((a, b) => b[1].scans - a[1].scans)
  if (!list.length) return null
  return (
    <div className="avoid-break">
      <h3 className="mb-1 text-sm font-bold">{title}</h3>
      <table className="w-full text-xs">
        <thead><tr className="text-left text-muted-foreground"><th className="py-1">{title.replace('By ', '')}</th><th>Scans</th><th>Trades</th><th>Won</th><th>Lost</th><th>Hit ratio</th><th className="text-right">Net P&amp;L</th></tr></thead>
        <tbody>
          {list.map(([k, e]) => (
            <tr key={k} className="border-t border-border">
              <td className="py-1 font-semibold">{k}</td><td>{e.scans}</td><td>{e.trades}</td>
              <td className="text-success">{e.won}</td><td className="text-danger">{e.lost}</td>
              <td className="font-semibold">{e.hit != null ? `${e.hit}%` : '—'}</td>
              <td className={cn('text-right font-semibold tabular-nums', tone(e.net))}>{rs(e.net)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/* The Pro monthly / date-range RESULTS report (like the Nov 2026 ledger):
   headline numbers, a one-paragraph answer, how results are checked, every
   trade with what happened, breakdowns, and the no-trade calls.
   Props: query {start,end,side,target,member}, summary, items, people. */
export function ResultsReport({ query, summary: s, items = [], people = [], className }) {
  if (!s) return null
  const who = people.find((p) => p.id === query?.member)?.name || 'whole team'
  const trades = items.filter((r) => { const d = r.meta?.card?.decision || r.meta?.decision || ''; return d && !d.includes('NO TRADE') })
  const skipped = items.filter((r) => !trades.includes(r))
  const n = (s.won || 0) + (s.lost || 0)
  const para = n
    ? `Of ${s.scans} scans, ${s.trades} suggested a trade and ${s.no_trade} said NO TRADE. Replaying each trade with the report's own stop loss, target, invalidation level and time exit on the real 5-minute option prices from Zerodha gives ${s.won} win${s.won === 1 ? '' : 's'} and ${s.lost} loss${s.lost === 1 ? '' : 'es'} (${s.hit_ratio}% hit ratio).`
      + (s.avg_win && s.avg_loss ? ` The average win (${rs(s.avg_win)}) was ${s.win_loss_size}× the average loss (${rs(-s.avg_loss)}),` : '')
      + ` so the period ends at about ${rs(s.net_inr)} before brokerage and taxes.`
      + (s.unchecked ? ` ${s.unchecked} trade${s.unchecked === 1 ? ' was' : 's were'} not checked (scanned with the market closed, or no price data).` : '')
      + (n < 30 ? ` ${n} checked trades are still too few to prove an edge — keep collecting.` : '')
    : `No trade in this period has a checked result yet. Results are filled in each evening at 15:45, or press "Check results now".`
  return (
    <article className={cn('space-y-6 text-sm', className)}>
      <section className="rounded-2xl bg-hero p-6 text-hero-foreground">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Garuda Pro · Scan results</p>
        <h1 className="mt-1 text-3xl font-bold">Scan History Results</h1>
        <p className="mt-1 opacity-80">{fmt(query?.start)} to {fmt(query?.end)} · {query?.side ? (query.side === 'selling' ? 'Options Selling' : 'Options Buying') : 'Buying + Selling'} · {query?.target || 'all instruments'} · {who}</p>
        <p className="mt-1 text-xs opacity-60">Prepared {new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })} · for review and learning</p>
      </section>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 print:grid-cols-6">
        <Tile k="Scans" v={s.scans} />
        <Tile k="Trades / No trade" v={`${s.trades} / ${s.no_trade}`} />
        <Tile k="Won / Lost" v={`${s.won} / ${s.lost}`} />
        <Tile k="Hit ratio" v={s.hit_ratio != null ? `${s.hit_ratio}%` : null} />
        <Tile k="Win size ÷ loss size" v={s.win_loss_size != null ? `${s.win_loss_size}×` : null} />
        <Tile k="Net P&L (before charges)" v={rs(s.net_inr)} cls={tone(s.net_inr)} />
      </div>
      <section className="avoid-break">
        <h2 className="mb-1 text-base font-bold">The answer in one paragraph</h2>
        <p className="leading-relaxed">{para}</p>
      </section>
      {s.safety && (
        <section className="avoid-break">
          <h2 className="mb-1 text-base font-bold">Does the safety exit help?</h2>
          <p className="leading-relaxed">
            The safety exit (the spot invalidation level) closed {s.safety.fired} trade{s.safety.fired === 1 ? '' : 's'}: it saved money {s.safety.saved} time{s.safety.saved === 1 ? '' : 's'} and cost money {s.safety.cost} time{s.safety.cost === 1 ? '' : 's'}.
            {' '}Over the same {s.safety.trades} trades, the net is <b className={tone(s.safety.with)}>{rs(s.safety.with)}</b> with it and <b className={tone(s.safety.without)}>{rs(s.safety.without)}</b> without it.
            {s.safety.missing > 0 && ` ${s.safety.missing} older safety-exit trade${s.safety.missing === 1 ? ' is' : 's are'} left out because the prices are no longer available.`}
            {s.safety.trades < 50 && ' Wait for about 50 trades before changing any rule.'}
          </p>
        </section>
      )}
      <section className="avoid-break space-y-1 text-xs text-muted-foreground">
        <h2 className="text-base font-bold text-foreground">How each result is checked</h2>
        <p><b className="text-foreground">Entry:</b> the report's own entry price, from the first full 5-minute candle after the scan time.</p>
        <p><b className="text-foreground">Exit:</b> whichever comes first — stop loss, target, the spot invalidation level, or the report's time exit. If the stop and the target are both touched inside one 5-minute candle, the stop is counted (the careful answer).</p>
        <p><b className="text-foreground">Prices:</b> real 5-minute option prices from Zerodha for that day — single options on each candle's high and low; spreads, straddles and iron flies on the whole position's value at each 5-minute close.</p>
        <p><b className="text-foreground">P&amp;L:</b> (exit − entry) × the report's quantity, before brokerage, STT and fees (about ₹60–130 a trade per leg).</p>
      </section>

      <section>
        <h2 className="mb-1 text-base font-bold">Trade-by-trade results</h2>
        <table className="w-full text-xs">
          <thead><tr className="text-left text-muted-foreground">
            <th className="py-1">#</th><th>Date &amp; time</th><th>Instrument</th><th>Decision</th><th>Legs</th><th>Entry</th><th>SL / Target</th><th>What happened</th><th>Exit</th><th className="text-right">P&amp;L</th>
          </tr></thead>
          <tbody>
            {trades.map((r, i) => {
              const t = r.meta?.card?.trade || {}
              const x = resultOf(r)
              return (
                <tr key={r.id} className="border-t border-border align-top">
                  <td className="py-1">{i + 1}</td>
                  <td className="whitespace-nowrap">{r.date}<br /><span className="text-muted-foreground">{r.time} · {r.user_name}</span></td>
                  <td className="font-semibold">{r.title}</td>
                  <td className="font-semibold">{r.meta?.card?.decision || r.meta?.decision}</td>
                  <td>{(t.legs || []).map((l, j) => (
                    <span key={j} className={cn('mr-1 whitespace-nowrap font-semibold', String(l.action).toUpperCase() === 'SELL' ? 'text-danger' : 'text-success')}>{l.action} {l.strike} {l.option_type}</span>
                  ))}</td>
                  <td className="tabular-nums">{x?.entry ?? t.entry_premium ?? t.net_credit ?? '—'}</td>
                  <td className="tabular-nums">{t.stop_loss ?? '—'} / {t.target ?? '—'}</td>
                  <td><b className={x?.status === 'win' ? 'text-success' : x?.status === 'loss' ? 'text-danger' : ''}>{x ? (x.status === 'win' || x.status === 'loss' || x.status === 'flat' ? `${x.label} — ${x.how}` : x.label) : 'Not checked yet'}</b>
                    {x && !['win', 'loss', 'flat'].includes(x.status) && <span className="block text-muted-foreground">{x.how}</span>}
                    {x?.plain && <span className="block text-muted-foreground">Without the safety exit: {x.plain.how} at {x.plain.exit_time}, <b className={tone(x.plain.pnl_inr)}>{rs(x.plain.pnl_inr)}</b></span>}</td>
                  <td className="whitespace-nowrap tabular-nums">{x?.exit_time ? `${x.exit_time} @ ${x.exit}` : '—'}</td>
                  <td className={cn('text-right font-bold tabular-nums', tone(x?.pnl_inr))}>{x?.pnl_inr != null ? rs(x.pnl_inr) : '—'}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot><tr className="border-t-2 border-foreground font-bold"><td colSpan={9} className="py-1">Total ({s.won} won · {s.lost} lost)</td><td className={cn('text-right tabular-nums', tone(s.net_inr))}>{rs(s.net_inr)}</td></tr></tfoot>
        </table>
      </section>

      <section className="grid gap-5 sm:grid-cols-2 print:grid-cols-2">
        <Group title="By instrument" rows={s.by?.instrument} />
        <Group title="By scan" rows={s.by?.scan} />
        <Group title="By decision" rows={s.by?.decision} />
        <Group title="By team member" rows={s.by?.member} />
      </section>

      {skipped.length > 0 && (
        <section className="avoid-break">
          <h2 className="mb-1 text-base font-bold">The NO TRADE calls — what the market did next</h2>
          <table className="w-full text-xs">
            <thead><tr className="text-left text-muted-foreground"><th className="py-1">Date &amp; time</th><th>Instrument</th><th>What happened after</th></tr></thead>
            <tbody>{skipped.map((r) => (
              <tr key={r.id} className="border-t border-border"><td className="py-1 whitespace-nowrap">{r.date} {r.time}</td><td className="font-semibold">{r.title}</td><td>{resultOf(r)?.how || 'Not checked yet'}</td></tr>
            ))}</tbody>
          </table>
        </section>
      )}

      <section className="avoid-break text-xs">
        <h2 className="mb-1 text-base font-bold">Words used</h2>
        <p><b>Hit ratio</b> — wins ÷ (wins + losses). <b>Win size ÷ loss size</b> — average win divided by average loss. <b>Profit factor</b> — money won ÷ money lost ({s.profit_factor ?? '—'} here; above 1 means profitable). <b>Invalidation</b> — the spot level that proves the idea wrong; exit at once. <b>Time exit</b> — the latest time to close, whatever the result.</p>
      </section>
    </article>
  )
}

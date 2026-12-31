import { useEffect, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Activity, BookOpen, Calculator, Gauge, ListChecks, NotebookPen, ShieldAlert, Sigma, Ticket } from 'lucide-react'
import { cn } from '@/lib/utils'
import { pdfFileName, printElement, renderMarkdown, shortName } from '@/lib/pdf'
import { Badge, Button, MoveChip } from '@/components/ui'
import { PdfButton } from '@/components/common'
import { Figure, FilterList, LegChips, LegText, OiChart, Pairs, ProbBars, Section, SplitMeter, inr, legTone, num } from './parts'

const LEGS = {
  buying: { call: 'Call Buy', put: 'Put Buy', straddle: 'Long Straddle' },
  selling: { call: 'Call Sell · Bear Call Spread', put: 'Put Sell · Bull Put Spread', straddle: 'Short Straddle · Iron Fly' },
}
const HEDGED = { 'CALL SELL': 'Bear Call Spread', 'PUT SELL': 'Bull Put Spread', 'SHORT STRADDLE': 'Iron Fly' }
const SIDE_TITLE = { buying: 'Options Buying (Intraday)', selling: 'Options Selling (Intraday)' }
const SIDE_FILE = { buying: 'Option Buying', selling: 'Option Selling' }
/* "Option Selling_Nifty50_12Dec26_1830" — made at the moment of download */
const fileName = (side, label) => pdfFileName(SIDE_FILE[side] || SIDE_FILE.buying, shortName(label))

const when = (stamp) => {
  if (!stamp) return ''
  const d = new Date(String(stamp).replace(' ', 'T'))
  return isNaN(d) ? String(stamp) : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })
}
const shortDate = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : null)

/* The Pro intraday option report: one fixed, designed layout for every scan
   (header, decision, trade ticket, filters, market picture, gap, risk, the
   full analysis). `result` = a scan payload or a saved Scan History item.
   Shows a PDF button that prints exactly this layout on A4; `autoPrint`
   opens the PDF once as soon as the report is on screen; `showAnalysis`
   false leaves out Claude's full written text. */
export function OptionReport({ result, className, actions, autoPrint = false, showAnalysis = true }) {
  const ref = useRef(null)
  const printed = useRef(false)
  const side = result?.side || result?.meta?.side || 'buying'
  const card = result?.card || result?.meta?.card || null
  const chart = result?.chart || result?.meta?.chart || null
  const report = result?.report || result?.report_md || ''
  const html = useMemo(() => renderMarkdown(report), [report])
  const sideTitle = SIDE_TITLE[side]
  const name = result?.label || result?.title || ''
  useEffect(() => {
    if (autoPrint && result && ref.current && !printed.current) {
      printed.current = true
      setTimeout(() => printElement(`${sideTitle} — ${name}`, ref.current, fileName(side, name)), 400)
    }
  }, [autoPrint, result, sideTitle, name, side])
  if (!result) return null

  const label = result.label || result.title || chart?.underlying || ''
  const decision = card?.decision || result.decision || result.meta?.decision || ''
  const probs = { ...(result.probs || result.meta?.probs || {}), ...(card?.probabilities || {}) }
  const best = result.best || result.meta?.best || (Object.keys(probs).length ? Object.entries(probs).sort((a, b) => (b[1] || 0) - (a[1] || 0))[0][0] : null)
  const t = card?.trade || {}
  const noTrade = !decision || decision.includes('NO TRADE')
  const selling = side === 'selling'
  const title = `${SIDE_TITLE[side]} — ${label}`
  const ch = chart?.change_pct
  const ranAt = result.run_at || result.created_at || result.as_of
  const ranBy = result.run_by_name || result.user_name
  const logId = result.history_id || result.id   /* saved report → "Log this trade" in the journal */

  return (
    <article ref={ref} className={cn('space-y-4 lg:space-y-5', className)}>
      {/* ---- header ---- */}
      <section className="rounded-2xl bg-hero p-4 text-hero-foreground shadow-lift sm:p-6">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">Garuda Pro · {SIDE_TITLE[side]}</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{label}</h2>
            <p className="mt-1 text-xs opacity-70">Scanned {when(ranAt)}{ranBy ? ` by ${ranBy}` : ''}{result.as_of ? ` · live data at ${String(result.as_of).slice(11, 16)}` : ''}</p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            {actions}
            {logId && card?.trade?.legs?.length > 0 && (
              <Button asChild size="sm" variant="soft"><Link to={`/app/journal?scan=${encodeURIComponent(logId)}`}><NotebookPen />Log this trade</Link></Button>
            )}
            {card?.trade?.entry_premium != null && card?.trade?.stop_loss != null && (
              <Button asChild size="sm" variant="soft"><Link to={`/app/calculator?${new URLSearchParams({ t: 'size', entry: card.trade.entry_premium, sl: card.trade.stop_loss, tgt: card.trade.target ?? '', lot: card.trade.lot_size || result.meta?.lot_size || '', symbol: label || '' })}`}><Calculator />Size this trade</Link></Button>
            )}
            <PdfButton title={title} file={() => fileName(side, label)} getElement={() => ref.current} variant="default" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6 print:grid-cols-6">
          {[
            ['Spot', num(chart?.spot ?? result.spot), ch != null ? `${ch > 0 ? '+' : ''}${ch}% today` : null, ch],
            ['Open · Prev close', chart?.open != null ? `${num(chart.open)}` : null, chart?.prev_close != null ? `prev ${num(chart.prev_close)}` : null],
            ['Gap', card?.gap?.type || (chart?.gap_pct != null ? `${chart.gap_pct}%` : null), card?.gap?.direction || (chart?.gap_pct != null ? `${chart.gap_pct}%` : null)],
            ['India VIX', num(chart?.vix), chart?.vix_prev != null && chart?.vix != null ? `prev ${num(chart.vix_prev)}` : null],
            ['Expiry', shortDate(chart?.expiry || result.expiry), chart?.dte != null ? `${chart.dte} day${chart.dte === 1 ? '' : 's'} left` : null],
            ['Lot size · PCR', num(chart?.lot_size ?? result.lot_size, 0), chart?.pcr != null ? `PCR ${chart.pcr}` : null],
          ].map(([k, v, n, move]) => (
            <div key={k} className="min-w-0 rounded-xl bg-white/10 px-3 py-2">
              <p className="truncate text-[11px] opacity-70">{k}</p>
              <p className="truncate text-base font-bold tabular-nums">{v ?? '—'}</p>
              {n && (move != null
                ? <MoveChip value={move} className="mt-0.5">{n}</MoveChip>
                : <p className="truncate text-[11px] opacity-80">{n}</p>)}
            </div>
          ))}
        </div>
      </section>

      {/* ---- result (filled in the same evening from real prices) ---- */}
      {(() => {
        const x = result.result || result.meta?.result
        if (!x || !['win', 'loss', 'flat', 'no-trade'].includes(x.status)) return null
        const won = x.status === 'win', lost = x.status === 'loss'
        return (
          <section className={cn('flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl p-4 sm:px-6',
            won ? 'bg-success-soft ring-1 ring-success/40' : lost ? 'bg-danger-soft ring-1 ring-danger/40' : 'bg-muted')}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Result — checked on real prices</p>
              <p className={cn('text-2xl font-bold', won && 'text-success', lost && 'text-danger')}>{x.status === 'no-trade' ? 'No trade' : won ? 'WON' : lost ? 'LOST' : 'Flat'}{x.how && x.status !== 'no-trade' ? ` · ${x.how}` : ''}</p>
            </div>
            {x.status === 'no-trade' ? <p className="text-sm">{x.how}</p> : (
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <span>Entry <b className="tabular-nums">{x.entry}</b></span>
                <span>Exit <b className="tabular-nums">{x.exit}</b> at <b>{x.exit_time}</b></span>
                <span>Points <b className="tabular-nums">{x.points > 0 ? '+' : ''}{x.points}</b> × {x.quantity}</span>
                <span className={cn('text-lg font-bold tabular-nums', won && 'text-success', lost && 'text-danger')}>{x.pnl_inr > 0 ? '+' : x.pnl_inr < 0 ? '−' : ''}₹{Math.abs(x.pnl_inr || 0).toLocaleString('en-IN')}</span>
              </div>
            )}
            {x.plain && (
              <div className="w-full space-y-1.5 border-t border-border pt-3 text-sm">
                <p>The line above follows the report's safety exit: leave when the spot goes {x.safety?.way || 'past'} <b className="tabular-nums">{x.safety?.level != null ? Number(x.safety.level).toLocaleString('en-IN') : 'the invalidation level'}</b>.</p>
                <p className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
                  <span>Without the safety exit: <b className={cn(x.plain.status === 'win' && 'text-success', x.plain.status === 'loss' && 'text-danger')}>{x.plain.status === 'win' ? 'WON' : x.plain.status === 'loss' ? 'LOST' : 'Flat'} · {x.plain.how}</b></span>
                  <span>Exit <b className="tabular-nums">{x.plain.exit}</b> at <b>{x.plain.exit_time}</b></span>
                  <b className={cn('tabular-nums', x.plain.pnl_inr > 0 && 'text-success', x.plain.pnl_inr < 0 && 'text-danger')}>{x.plain.pnl_inr > 0 ? '+' : x.plain.pnl_inr < 0 ? '−' : ''}₹{Math.abs(x.plain.pnl_inr || 0).toLocaleString('en-IN')}</b>
                </p>
                <p className="text-xs text-muted-foreground">Only stop loss, target and time exit are used here. It is for learning; the main result and the hit ratio always follow the full plan.</p>
              </div>
            )}
          </section>
        )
      })()}

      {/* ---- decision ---- */}
      <div className="grid gap-4 lg:grid-cols-5 lg:gap-5 print:grid-cols-5">
        <Section className="lg:col-span-3 print:col-span-3" title="Decision" icon={<Gauge />}
          aside={card?.filters_total ? <Badge variant={card.filters_passed >= (card.filters_needed || 4) ? 'yellow' : 'muted'}>Filters {card.filters_passed}/{card.filters_total} · need {card.filters_needed || 4}</Badge> : null}>
          <p className="text-4xl font-bold tracking-tight sm:text-5xl">{decision || 'See the analysis'}</p>
          {HEDGED[decision] && <Badge variant="butter" className="mt-2">Hedged — {HEDGED[decision]}, never naked</Badge>}
          {!noTrade && t.legs?.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">What to do — <span className="text-danger">red = SELL</span> · <span className="text-success">green = BUY</span></p>
              <LegChips legs={t.legs} />
            </div>
          )}
          {card?.headline && <p className="mt-3 text-sm leading-relaxed"><LegText text={card.headline} legs={noTrade ? [] : t.legs} /></p>}
          {card?.reasons?.length > 0 && (
            <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
              {card.reasons.slice(0, 5).map((r, i) => <li key={i} className="flex gap-2"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" /><span><LegText text={r} legs={noTrade ? [] : t.legs} /></span></li>)}
            </ul>
          )}
        </Section>
        <Section className="lg:col-span-2 print:col-span-2" title="Probability of each trade" icon={<Sigma />}>
          <ProbBars best={best} items={Object.entries(LEGS[side]).map(([k, l]) => ({ key: k, label: l, value: probs[k], edge: card?.edges?.[k] }))} />
        </Section>
      </div>

      {/* ---- trade ticket ---- */}
      <Section title={noTrade ? 'No trade' : 'Trade ticket'} icon={<Ticket />}
        aside={!noTrade && t.time_exit ? <Badge variant="ink">Time exit {t.time_exit}</Badge> : null}>
        {noTrade ? (
          <p className="text-sm text-muted-foreground">The scan found no trade worth taking now — the reasons are above and in the full analysis. Wait for the next scan window.</p>
        ) : (
          <div className="space-y-4">
            {t.legs?.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-sm">
                  <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1.5 pr-3 font-medium">Leg</th><th className="pr-3 font-medium">Strike</th><th className="pr-3 font-medium">Type</th><th className="pr-3 font-medium">Symbol</th><th className="text-right font-medium">Entry</th></tr></thead>
                  <tbody>
                    {t.legs.map((l, i) => (
                      <tr key={i} className="border-t border-border">
                        <td className="py-2 pr-3"><span className={cn('rounded-md px-2 py-0.5 text-xs font-bold', legTone(l.action))}>{l.action}</span></td>
                        <td className={cn('pr-3 font-bold tabular-nums', l.action === 'SELL' ? 'text-danger' : 'text-success')}>{num(l.strike, 0) ?? '—'}</td>
                        <td className={cn('pr-3 font-semibold', l.action === 'SELL' ? 'text-danger' : 'text-success')}>{l.option_type || '—'}</td>
                        <td className="pr-3 font-mono text-xs">{l.symbol || '—'}</td>
                        <td className="text-right font-semibold tabular-nums">{num(l.entry) ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6 print:grid-cols-6">
              <Figure label={selling ? 'Net credit' : 'Entry premium'} value={num(selling ? (t.net_credit ?? t.entry_premium) : t.entry_premium)} big />
              <Figure label="Stop loss" value={num(t.stop_loss)} note={t.stop_loss_text} tone="text-danger" className="ring-1 ring-danger/30" big />
              <Figure label="Target" value={num(t.target)} note={t.target_text} tone="text-success" className="ring-1 ring-success/30" big />
              <Figure label="Quantity" value={num(t.quantity, 0)} note={t.lots && t.lot_size ? `${t.lots} lot${t.lots > 1 ? 's' : ''} × ${t.lot_size}` : null} big />
              <Figure label={selling ? 'Max loss' : 'Money at risk'} value={inr(selling ? (t.max_loss ?? t.risk_inr) : t.risk_inr)} note="if the stop loss is hit" tone="text-danger" big />
              <Figure label={selling ? 'Max profit' : 'Possible profit'} value={inr(selling ? (t.max_profit ?? t.reward_inr) : t.reward_inr)} note={t.reward_risk ? `reward ${t.reward_risk} × risk` : null} tone="text-success" big />
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
              {t.instrument && <span>Instrument <b className="text-foreground">{t.instrument}</b></span>}
              {t.expiry && <span>Expiry <b className="text-foreground">{t.expiry}</b></span>}
              {t.breakeven && <span>Breakeven <b className="text-foreground">{t.breakeven}</b></span>}
              {t.invalidation && <span>Invalidation <b className="text-danger">{t.invalidation}</b></span>}
            </div>
          </div>
        )}
      </Section>

      {/* ---- filters + market picture ---- */}
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5 print:grid-cols-2">
        <Section title="Filter scorecard" icon={<ListChecks />}><FilterList filters={card?.filters || []} /></Section>
        <Section title="Market picture — open interest" icon={<Activity />}
          aside={chart?.straddle ? <Badge variant="butter">Straddle {num(chart.straddle)} · range {num(chart.range_low, 0)}–{num(chart.range_high, 0)}</Badge> : null}>
          <OiChart chart={chart} legs={noTrade ? [] : t.legs || []} />
          {chart?.strikes?.length > 0 && (
            <p className="mt-2 text-xs text-muted-foreground">
              <span className="font-semibold text-danger">Highest call OI (resistance) {chart.max_ce_oi}</span> · <span className="font-semibold text-success">highest put OI (support) {chart.max_pe_oi}</span>. Shaded band = the range the ATM straddle price allows.{!noTrade && t.legs?.length > 0 && <> Strike in a <span className="font-semibold text-danger">red</span> box = you SELL it, <span className="font-semibold text-success">green</span> = you BUY it.</>}
            </p>
          )}
        </Section>
      </div>

      {/* ---- gap + calculations + risk ---- */}
      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5 print:grid-cols-3">
        <Section title="Gap analysis" icon={<Gauge />}>
          <p className="text-lg font-bold">{card?.gap?.type || '—'}{card?.gap?.pct != null ? ` · ${card.gap.pct}%` : ''}</p>
          <p className="mb-3 text-xs text-muted-foreground">{card?.gap?.direction || ''}</p>
          <SplitMeter left={card?.gap?.continuation_pct} right={card?.gap?.reversal_pct} leftLabel="Continuation" rightLabel="Reversal" />
          {card?.gap?.note && <p className="mt-3 text-xs text-muted-foreground">{card.gap.note}</p>}
        </Section>
        <Section title="Key calculations" icon={<Sigma />}><Pairs rows={card?.calculations || []} /></Section>
        <Section title="Risk" icon={<ShieldAlert />}><Pairs rows={card?.risk || []} /></Section>
      </div>

      {/* ---- full analysis ---- */}
      {report && showAnalysis && (
        <section className="rounded-2xl border border-border/60 bg-card p-4 shadow-soft sm:p-5">
          <details open={!card}>
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground [&_svg]:size-4">
              <BookOpen />Full analysis (as written by the scan)<span className="no-print ml-auto text-xs normal-case tracking-normal">click to open / close</span>
            </summary>
            <div className="md-report mt-4" dangerouslySetInnerHTML={{ __html: html }} />
          </details>
        </section>
      )}
    </article>
  )
}

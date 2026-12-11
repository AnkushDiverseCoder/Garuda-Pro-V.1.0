import { CircleCheck, CircleX } from 'lucide-react'
import { cn } from '@/lib/utils'

/* Small building blocks of the Pro option report (used only by OptionReport). */

export const num = (v, d = 2) => (v == null || v === '' || isNaN(Number(v)) ? null
  : Number(v).toLocaleString('en-IN', { maximumFractionDigits: d }))
export const inr = (v) => (v == null ? null : `₹${Math.round(Number(v)).toLocaleString('en-IN')}`)

export function Section({ title, icon, aside, children, className }) {
  return (
    <section className={cn('rounded-2xl border border-border/60 bg-card p-4 shadow-soft sm:p-5', className)}>
      {(title || aside) && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {title && <h3 className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground [&_svg]:size-4">{icon}{title}</h3>}
          {aside}
        </div>
      )}
      {children}
    </section>
  )
}

/* One figure: small label, big value, optional note. */
export function Figure({ label, value, note, tone, big = false, className }) {
  return (
    <div className={cn('min-w-0 rounded-xl bg-muted/70 px-3 py-2.5', className)}>
      <p className="truncate text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className={cn('truncate font-bold tabular-nums', big ? 'text-xl' : 'text-base', tone)}>{value ?? '—'}</p>
      {note && <p className="truncate text-[11px] text-muted-foreground">{note}</p>}
    </div>
  )
}

/* Three probabilities, the highest one marked. */
export function ProbBars({ items, best }) {
  return (
    <div className="space-y-2">
      {items.map(({ key, label, value, edge }) => {
        const top = key === best
        return (
          <div key={key} className={cn('space-y-1.5 rounded-xl px-3 py-2.5', top && 'bg-primary-soft ring-2 ring-primary')}>
            {top && <p className="text-[10px] font-bold uppercase tracking-widest text-foreground">Highest probability</p>}
            <div className="flex items-center justify-between gap-3">
              <span className={cn('flex min-w-0 items-center gap-1.5 text-sm', top ? 'font-bold' : 'text-muted-foreground')}>
                {label}{top && <CircleCheck className="size-4 shrink-0" aria-label="highest" />}
              </span>
              <span className="flex items-center gap-2">
                {edge != null && <span className="whitespace-nowrap text-[11px] text-muted-foreground">edge {edge}</span>}
                <span className={cn('tabular-nums', top ? 'rounded-full bg-ink px-3 py-0.5 text-2xl font-bold text-ink-foreground' : 'text-lg font-semibold text-muted-foreground')}>{value != null ? `${value}%` : '—'}</span>
              </span>
            </div>
            <div className={cn('h-2.5 overflow-hidden rounded-full', top ? 'bg-card' : 'bg-muted')}>
              <div className={cn('h-full rounded-full', top ? 'bg-ink' : 'bg-foreground/25')} style={{ width: `${Math.min(100, value || 0)}%` }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* SELL = red, BUY = green (owner, 11 Dec 2026) — one chip per leg, and the
   same colours on any "25,900 CE" written in a sentence. */
export const legTone = (action) => (String(action).toUpperCase() === 'SELL'
  ? 'bg-danger-soft text-danger ring-1 ring-danger/40' : 'bg-success-soft text-success ring-1 ring-success/40')

export function LegChips({ legs = [] }) {
  if (!legs.length) return null
  return (
    <div className="flex flex-wrap gap-2">
      {legs.map((l, i) => (
        <span key={i} className={cn('inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-bold tabular-nums', legTone(l.action))}>
          <span className="text-[10px] uppercase tracking-wider">{l.action}</span>
          {l.strike != null ? Number(l.strike).toLocaleString('en-IN') : ''} {l.option_type || ''}
          {l.entry != null && <span className="text-xs font-semibold opacity-80">@ {l.entry}</span>}
        </span>
      ))}
    </div>
  )
}

const STRIKE = /(\d{1,2},\d{2},\d{3}|\d{1,3}(?:,\d{3})+|\d{3,6})(\s?)(CE|PE)\b/g
export function LegText({ text, legs = [] }) {
  if (!text) return null
  const side = {}
  for (const l of legs) if (l.strike != null && l.option_type) side[`${Number(l.strike)}${String(l.option_type).toUpperCase()}`] = l.action
  const out = []
  let last = 0
  for (const m of String(text).matchAll(STRIKE)) {
    const act = side[`${Number(m[1].replace(/,/g, ''))}${m[3]}`]
    if (!act) continue
    out.push(text.slice(last, m.index))
    out.push(<span key={m.index} className={cn('whitespace-nowrap rounded px-1 font-bold', legTone(act))}>{m[0]}</span>)
    last = m.index + m[0].length
  }
  out.push(text.slice(last))
  return <>{out}</>
}

/* Filter engine A–F: ✔ / ✘ with the measured value. */
export function FilterList({ filters = [] }) {
  if (!filters.length) return <p className="text-sm text-muted-foreground">The filter details are in the full analysis.</p>
  return (
    <ul className="divide-y divide-border">
      {filters.map((f, i) => (
        <li key={i} className="flex items-start gap-3 py-2.5">
          <span className={cn('mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
            f.passed ? 'bg-success-soft text-success ring-1 ring-success/40' : 'bg-danger-soft text-danger ring-1 ring-danger/40')}>{f.code}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{f.name}</p>
            <p className="text-xs text-muted-foreground">{f.value}</p>
          </div>
          {f.passed
            ? <CircleCheck className="mt-1 size-5 shrink-0 text-success" aria-label="passed" />
            : <CircleX className="mt-1 size-5 shrink-0 text-danger" aria-label="not passed" />}
        </li>
      ))}
    </ul>
  )
}

/* Two-sided meter: continuation vs reversal. */
export function SplitMeter({ left, right, leftLabel, rightLabel }) {
  const l = Number(left) || 0, r = Number(right) || 0, t = l + r || 1
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs"><span>{leftLabel} <b className="tabular-nums">{left != null ? `${left}%` : '—'}</b></span><span><b className="tabular-nums">{right != null ? `${right}%` : '—'}</b> {rightLabel}</span></div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-foreground/80" style={{ width: `${(l / t) * 100}%` }} />
        <div className="h-full bg-primary" style={{ width: `${(r / t) * 100}%` }} />
      </div>
    </div>
  )
}

/* Label / value rows. */
export function Pairs({ rows = [] }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">See the full analysis.</p>
  return (
    <dl className="divide-y divide-border text-sm">
      {rows.map((r, i) => (
        <div key={i} className="flex items-start justify-between gap-4 py-2">
          <dt className="text-muted-foreground">{r.label}</dt>
          <dd className="max-w-[60%] text-right font-semibold">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/* Open interest by strike (calls dark, puts yellow), ATM marked, the
   straddle's implied range shaded, spot drawn as a line. Real Zerodha data.
   Highest call OI (resistance) in red, highest put OI (support) in green;
   the trade's own strikes tagged SELL (red) / BUY (green). */
export function OiChart({ chart, legs = [] }) {
  const rows = (chart?.strikes || []).filter((s) => s.ce_oi != null || s.pe_oi != null)
  if (!rows.length) return <p className="text-sm text-muted-foreground">No option-chain data was saved with this scan.</p>
  const max = Math.max(...rows.map((s) => Math.max(s.ce_oi || 0, s.pe_oi || 0)), 1)
  const W = 520, rowH = 18, top = 22, H = top + rows.length * rowH + 6, mid = W / 2, half = mid - 52
  const yOf = (strike) => {
    const i = rows.findIndex((s) => s.strike >= strike)
    if (i <= 0) return top + (i === 0 ? 0 : rows.length * rowH)
    const a = rows[i - 1], b = rows[i]
    return top + (i - 1) * rowH + rowH / 2 + ((strike - a.strike) / (b.strike - a.strike)) * rowH
  }
  const maxCe = rows.reduce((a, s) => ((s.ce_oi || 0) > (a.ce_oi || 0) ? s : a), rows[0]).strike
  const maxPe = rows.reduce((a, s) => ((s.pe_oi || 0) > (a.pe_oi || 0) ? s : a), rows[0]).strike
  const tag = {}
  for (const l of legs) if (l.strike != null && l.option_type) (tag[Number(l.strike)] ||= []).push(l)
  const lakh = (v) => (v >= 1e7 ? `${(v / 1e7).toFixed(2)}Cr` : v >= 1e5 ? `${(v / 1e5).toFixed(1)}L` : v >= 1e3 ? `${(v / 1e3).toFixed(0)}K` : String(v || 0))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Open interest by strike">
      <text x={mid - 30} y={12} textAnchor="end" className="fill-muted-foreground text-[10px]">Call OI ←</text>
      <text x={mid + 30} y={12} className="fill-muted-foreground text-[10px]">→ Put OI</text>
      {chart.range_low != null && chart.range_high != null && (
        <rect x={0} width={W} y={Math.min(yOf(chart.range_low), yOf(chart.range_high))}
          height={Math.abs(yOf(chart.range_high) - yOf(chart.range_low))} className="fill-primary/15" />
      )}
      {rows.map((s, i) => {
        const y = top + i * rowH, atm = s.strike === chart.atm
        const cw = ((s.ce_oi || 0) / max) * half, pw = ((s.pe_oi || 0) / max) * half
        return (
          <g key={s.strike}>
            <rect x={mid - 30 - cw} y={y + 3} width={cw} height={rowH - 6} rx={3} className={s.strike === maxCe ? 'fill-danger' : 'fill-foreground/55'} />
            <rect x={mid + 30} y={y + 3} width={pw} height={rowH - 6} rx={3} className={s.strike === maxPe ? 'fill-success' : 'fill-primary/70'} />
            {(() => {
              const ls = tag[s.strike] || []
              const sell = ls.some((l) => String(l.action).toUpperCase() === 'SELL')
              return ls.length > 0 && <rect x={mid - 28} y={y + 1.5} width={56} height={rowH - 3} rx={5} className={sell ? 'fill-danger' : 'fill-success'} />
            })()}
            <text x={mid} y={y + rowH / 2 + 3.5} textAnchor="middle"
              className={cn('text-[10px] tabular-nums', tag[s.strike] ? 'fill-white font-bold' : atm ? 'fill-foreground font-bold' : 'fill-muted-foreground')}>{s.strike}</text>
            {s.strike === maxCe
              ? <text x={mid - 26 - cw} y={y + rowH / 2 + 3.5} className="fill-white text-[9px] font-bold">Resistance · {lakh(s.ce_oi)}</text>
              : cw > 34 && <text x={mid - 34 - cw} y={y + rowH / 2 + 3.5} textAnchor="end" className="fill-muted-foreground text-[9px]">{lakh(s.ce_oi)}</text>}
            {s.strike === maxPe
              ? <text x={mid + 26 + pw} y={y + rowH / 2 + 3.5} textAnchor="end" className="fill-white text-[9px] font-bold">{lakh(s.pe_oi)} · Support</text>
              : pw > 34 && <text x={mid + 34 + pw} y={y + rowH / 2 + 3.5} className="fill-muted-foreground text-[9px]">{lakh(s.pe_oi)}</text>}
          </g>
        )
      })}
      {chart.spot != null && (
        <g>
          <line x1={0} x2={W} y1={yOf(chart.spot)} y2={yOf(chart.spot)} className="stroke-foreground" strokeWidth={1.5} strokeDasharray="4 3" />
          <text x={W - 2} y={yOf(chart.spot) - 3} textAnchor="end" className="fill-foreground text-[10px] font-bold">spot {num(chart.spot)}</text>
        </g>
      )}
    </svg>
  )
}

import { useRef } from 'react'
import { Activity, ArrowDownRight, ArrowUpRight, BarChart3, Check, Gauge, Layers, LineChart, Minus, MoveVertical, ShieldHalf, Sigma, TrendingUp, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Card, MoveChip } from '@/components/ui'
import { PdfButton } from '@/components/common'
import { pdfFileName, shortDay, shortName } from '@/lib/pdf'

const n2 = (v, d = 2) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: d }))
const oiTxt = (v) => {
  if (v == null) return '—'
  const a = Math.abs(v), s = v < 0 ? '−' : ''
  return a >= 1e7 ? `${s}${(a / 1e7).toFixed(2)}Cr` : a >= 1e5 ? `${s}${(a / 1e5).toFixed(1)}L` : a >= 1e3 ? `${s}${(a / 1e3).toFixed(0)}K` : `${s}${a}`
}
const signed = (v, f = oiTxt) => (v == null ? '—' : `${v > 0 ? '+' : ''}${f(v)}`)
const tone = (v) => (v > 0 ? 'text-success' : v < 0 ? 'text-danger' : '')
const BUILD = {
  LB: ['Long build-up', 'LB', 'bg-success-soft text-success'],
  SB: ['Short build-up', 'SB', 'bg-danger-soft text-danger'],
  SC: ['Short covering', 'SC', 'bg-success-soft text-success'],
  LU: ['Long unwinding', 'LU', 'bg-danger-soft text-danger'],
}
const TONE = { up: 'border-l-success', down: 'border-l-danger', neutral: 'border-l-primary' }

function Section({ title, icon, aside, children, className }) {
  return (
    <section className={cn('rounded-2xl border border-border/60 bg-card p-4 shadow-soft sm:p-5', className)}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground [&_svg]:size-4">{icon}{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  )
}

/* ---- B: the chain ---- */
function ChainTable({ d }) {
  const rows = d.rows || []
  const max = Math.max(1, ...rows.flatMap((r) => [r.CE?.oi || 0, r.PE?.oi || 0]))
  const ceWall = d.resistance?.[0]?.strike, peWall = d.support?.[0]?.strike
  const spot = d.picture?.spot
  const Bar = ({ v, side, wall }) => (
    <div className="relative min-w-[86px] print:min-w-[52px]">
      <div className={cn('absolute inset-y-0.5 rounded', side === 'CE' ? 'right-0' : 'left-0',
        wall ? (side === 'CE' ? 'bg-danger/30' : 'bg-success/30') : 'bg-foreground/10')} style={{ width: `${((v || 0) / max) * 100}%` }} />
      <span className={cn('relative block px-1 tabular-nums', side === 'CE' ? 'text-right' : 'text-left', wall && (side === 'CE' ? 'font-bold text-danger' : 'font-bold text-success'))}>{oiTxt(v)}</span>
    </div>
  )
  const Tag = ({ b }) => (b ? <span className={cn('ml-1 rounded px-1 text-[9px] font-bold', BUILD[b][2])} title={BUILD[b][0]}>{BUILD[b][1]}</span> : null)
  let spotDrawn = false
  return (
    <div className="overflow-x-auto print:overflow-visible">
      <table className="w-full min-w-[980px] text-xs print:min-w-0 print:text-[9px]">
        <thead>
          <tr className="text-[11px] text-muted-foreground">
            <th colSpan={6} className="pb-1 text-center font-semibold text-danger">CALLS</th><th />
            <th colSpan={6} className="pb-1 text-center font-semibold text-success">PUTS</th>
          </tr>
          <tr className="border-b border-border text-left text-[11px] text-muted-foreground [&>th]:px-1.5 [&>th]:py-1.5 [&>th]:font-medium">
            <th className="text-right">OI</th><th className="text-right">OI chg</th><th className="text-right">Volume</th><th className="text-right">IV</th><th className="text-right">Chg</th><th className="text-right">LTP</th>
            <th className="text-center">Strike</th>
            <th>LTP</th><th>Chg</th><th>IV</th><th>Volume</th><th>OI chg</th><th>OI</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const atm = r.strike === d.atm
            const ceItm = spot != null && r.strike < spot, peItm = spot != null && r.strike > spot
            const line = !spotDrawn && spot != null && r.strike > spot
            if (line) spotDrawn = true
            return [
              line && (
                <tr key={`spot-${r.strike}`}><td colSpan={13} className="py-1.5">
                  <div className="flex items-center gap-2"><div className="h-px flex-1 border-t-2 border-dashed border-foreground" /><span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold text-ink-foreground">spot {n2(spot)}</span><div className="h-px flex-1 border-t-2 border-dashed border-foreground" /></div>
                </td></tr>
              ),
              <tr key={r.strike} className="border-b border-border/50 [&>td]:px-1.5 [&>td]:py-1.5">
                <td className={cn(ceItm && 'bg-primary-soft/50')}><Bar v={r.CE?.oi} side="CE" wall={r.strike === ceWall} /></td>
                <td className={cn('text-right tabular-nums', ceItm && 'bg-primary-soft/50', tone(r.CE?.oi_chg))}>{signed(r.CE?.oi_chg)}</td>
                <td className={cn('text-right tabular-nums text-muted-foreground', ceItm && 'bg-primary-soft/50')}>{oiTxt(r.CE?.vol)}</td>
                <td className={cn('text-right tabular-nums', ceItm && 'bg-primary-soft/50')}>{r.CE?.iv ?? '—'}{r.CE?.iv_up && <span className="text-[9px] text-muted-foreground"> ↑</span>}</td>
                <td className={cn('text-right tabular-nums', ceItm && 'bg-primary-soft/50', tone(r.CE?.chg))}>{signed(r.CE?.chg, (v) => n2(v))}</td>
                <td className={cn('whitespace-nowrap text-right font-semibold tabular-nums', ceItm && 'bg-primary-soft/50')}>{n2(r.CE?.ltp)}<Tag b={r.CE?.buildup} /></td>
                <td className={cn('text-center font-bold tabular-nums', atm ? 'bg-ink text-ink-foreground' : 'bg-muted')}>{n2(r.strike, 2)}</td>
                <td className={cn('whitespace-nowrap font-semibold tabular-nums', peItm && 'bg-primary-soft/50')}>{n2(r.PE?.ltp)}<Tag b={r.PE?.buildup} /></td>
                <td className={cn('tabular-nums', peItm && 'bg-primary-soft/50', tone(r.PE?.chg))}>{signed(r.PE?.chg, (v) => n2(v))}</td>
                <td className={cn('tabular-nums', peItm && 'bg-primary-soft/50')}>{r.PE?.iv ?? '—'}{r.PE?.iv_up && <span className="text-[9px] text-muted-foreground"> ↑</span>}</td>
                <td className={cn('tabular-nums text-muted-foreground', peItm && 'bg-primary-soft/50')}>{oiTxt(r.PE?.vol)}</td>
                <td className={cn('tabular-nums', peItm && 'bg-primary-soft/50', tone(r.PE?.oi_chg))}>{signed(r.PE?.oi_chg)}</td>
                <td className={cn(peItm && 'bg-primary-soft/50')}><Bar v={r.PE?.oi} side="PE" wall={r.strike === peWall} /></td>
              </tr>,
            ]
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Shaded = in the money. <span className="font-semibold text-danger">Red OI</span> = biggest call wall (resistance), <span className="font-semibold text-success">green OI</span> = biggest put wall (support).
        Tags: <b>LB</b> long build-up · <b>SB</b> short build-up · <b>SC</b> short covering · <b>LU</b> long unwinding. IV ↑ = higher than yesterday. IV worked out from the price (Zerodha gives none).
      </p>
    </div>
  )
}

/* ---- scorecard: six direction checks ---- */
const LEAN = {
  bull: ['Bullish', 'bg-success text-white', <Check key="b" className="size-3.5" />],
  bear: ['Bearish', 'bg-danger text-white', <X key="r" className="size-3.5" />],
  neutral: ['Neutral', 'bg-muted text-foreground', <Minus key="n" className="size-3.5" />],
}
function Scorecard({ sc }) {
  if (!sc) return null
  const total = Math.max(1, sc.counted)
  return (
    <Section title="Conviction scorecard" icon={<Gauge />} aside={<span className="text-xs font-semibold">{sc.summary}</span>}>
      <div className="mb-3 flex h-2.5 overflow-hidden rounded-full bg-muted">
        <div className="bg-success" style={{ width: `${(sc.bull / total) * 100}%` }} />
        <div className="flex-1" />
        <div className="bg-danger" style={{ width: `${(sc.bear / total) * 100}%` }} />
      </div>
      <div className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3 print:grid-cols-2">
        {sc.rows.map((r) => {
          const l = LEAN[r.lean]
          return (
            <div key={r.name} className="flex items-start gap-3 rounded-xl bg-muted/50 px-3 py-2">
              <span className={cn('mt-0.5 flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold', l ? l[1] : 'bg-muted text-muted-foreground')}>{l ? l[2] : null}{l ? l[0] : 'Waiting'}</span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{r.name}</p>
                <p className="text-xs text-muted-foreground">{r.why}</p>
              </div>
            </div>
          )
        })}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Verdict needs at least 2 more checks on one side than the other; otherwise it says Neutral / range. "Waiting" rows are not counted.</p>
    </Section>
  )
}

/* ---- futures ---- */
function Futures({ f }) {
  return (
    <Section title="Futures" icon={<TrendingUp />}>
      {!f ? <p className="text-sm text-muted-foreground">Futures are not available for this name.</p> : (
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-2xl font-bold tabular-nums">{n2(f.ltp)}</span>
            {f.chg != null && <span className={cn('text-sm font-semibold tabular-nums', tone(f.chg))}>{f.chg > 0 ? '+' : ''}{n2(f.chg)} ({f.chg_pct}%)</span>}
            {f.buildup && <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-bold', BUILD[f.buildup][2])}>{BUILD[f.buildup][0]}</span>}
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-muted/60 px-3 py-2"><p className="text-muted-foreground">{f.premium >= 0 ? 'Premium' : 'Discount'} to spot</p><p className="font-bold tabular-nums">{f.premium > 0 ? '+' : ''}{n2(f.premium)} ({f.premium_pct}%)</p></div>
            <div className="rounded-xl bg-muted/60 px-3 py-2"><p className="text-muted-foreground">Open interest</p><p className="font-bold tabular-nums">{oiTxt(f.oi)} <span className={cn('font-semibold', tone(f.oi_chg))}>{f.oi_chg != null ? `(${signed(f.oi_chg)})` : ''}</span></p></div>
          </div>
          <p className="text-[11px] text-muted-foreground">{f.symbol} · expiry {f.expiry}. Futures show what the big directional money did today; the chain shows the option writers.</p>
        </div>
      )}
    </Section>
  )
}

/* ---- wall shift ---- */
function WallShift({ w }) {
  if (!w) return null
  const Line = ({ label, now, prev, move, c }) => (
    <div className="flex items-center gap-3 rounded-xl bg-muted/60 px-3 py-2">
      <span className="w-20 text-xs text-muted-foreground">{label}</span>
      <span className="tabular-nums text-sm">{prev != null ? n2(prev, 2) : '—'}</span>
      <span className="text-muted-foreground">→</span>
      <span className={cn('tabular-nums text-lg font-bold', c)}>{now != null ? n2(now, 2) : '—'}</span>
      <span className={cn('ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold', move === 'up' ? 'bg-success-soft text-success' : move === 'down' ? 'bg-danger-soft text-danger' : 'bg-muted text-muted-foreground')}>
        {move === 'up' ? '▲ moved up' : move === 'down' ? '▼ moved down' : move === 'same' ? 'unchanged' : 'not known'}
      </span>
    </div>
  )
  return (
    <Section title="Wall shift vs yesterday" icon={<MoveVertical />}>
      <div className="space-y-2">
        <Line label="Resistance" now={w.resistance_now} prev={w.resistance_prev} move={w.resistance_move} c="text-danger" />
        <Line label="Support" now={w.support_now} prev={w.support_prev} move={w.support_move} c="text-success" />
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Walls moving UP = bulls gaining ground (support rising, ceiling lifted); moving DOWN = bears gaining.</p>
    </Section>
  )
}

/* ---- premium: cheap or costly ---- */
function Premium({ p }) {
  if (!p) return null
  const pos = p.ratio == null ? null : Math.min(100, Math.max(0, ((p.ratio - 0.6) / 1.0) * 100))
  const badge = { cheap: 'bg-success-soft text-success', costly: 'bg-danger-soft text-danger', fair: 'bg-primary-soft text-foreground' }[p.level]
  return (
    <Section title="Option premium — cheap or costly?" icon={<Sigma />} aside={p.level && <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-bold uppercase', badge)}>{p.level}</span>}>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div className="rounded-xl bg-muted/60 px-3 py-2"><p className="text-muted-foreground">ATM IV</p><p className="text-base font-bold tabular-nums">{p.atm_iv != null ? `${p.atm_iv}%` : '—'}</p></div>
        <div className="rounded-xl bg-muted/60 px-3 py-2"><p className="text-muted-foreground">Real 20-day move</p><p className="text-base font-bold tabular-nums">{p.hv20 != null ? `${p.hv20}%` : '—'}</p>{p.hv_low != null && <p className="text-[10px] text-muted-foreground">1-yr {p.hv_low}–{p.hv_high}%</p>}</div>
        <div className="rounded-xl bg-muted/60 px-3 py-2"><p className="text-muted-foreground">{p.vix_rank != null ? 'VIX in 1-yr range' : 'IV ÷ real move'}</p><p className="text-base font-bold tabular-nums">{p.vix_rank != null ? `${p.vix_rank}%` : p.ratio ?? '—'}</p>{p.vix_rank != null && <p className="text-[10px] text-muted-foreground">IV ÷ real move {p.ratio ?? '—'}</p>}</div>
      </div>
      {pos != null && (
        <div className="mt-3">
          <div className="relative h-2.5 rounded-full bg-gradient-to-r from-success via-primary to-danger">
            <span className="absolute -top-1 size-4.5 -translate-x-1/2 rounded-full border-2 border-card bg-foreground" style={{ left: `${pos}%`, width: 18, height: 18 }} />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground"><span>cheap · buyers</span><span>fair</span><span>costly · sellers</span></div>
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">{p.text}</p>
    </Section>
  )
}

/* ---- intraday OI trail ---- */
function Trail({ pts }) {
  const W = 640, H = 170, P = { l: 44, r: 40, t: 10, b: 22 }
  if (!pts || pts.length < 2) {
    return (
      <Section title="OI & PCR through the day" icon={<LineChart />}>
        <p className="text-sm text-muted-foreground">The chart builds itself during market hours (a point every few minutes from 9:15). {pts?.length === 1 ? `First point at ${pts[0].t}.` : 'No points yet today.'}</p>
      </Section>
    )
  }
  const oiMax = Math.max(...pts.flatMap((p) => [p.ce, p.pe])), oiMin = Math.min(...pts.flatMap((p) => [p.ce, p.pe]))
  const pc = pts.map((p) => p.pcr).filter((v) => v != null)
  const pMax = Math.max(...pc), pMin = Math.min(...pc)
  const x = (i) => P.l + (i / (pts.length - 1)) * (W - P.l - P.r)
  const y = (v, lo, hi) => P.t + (1 - (v - lo) / ((hi - lo) || 1)) * (H - P.t - P.b)
  const path = (k, lo, hi) => pts.map((p, i) => (p[k] == null ? '' : `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k], lo, hi).toFixed(1)}`)).join(' ')
  const a = pts[0], b = pts[pts.length - 1]
  const ticks = [0, Math.floor((pts.length - 1) / 2), pts.length - 1]
  return (
    <Section title="OI & PCR through the day" icon={<LineChart />}
      aside={<span className="text-xs">PCR <b>{a.pcr}</b> at {a.t} → <b className={b.pcr > a.pcr ? 'text-success' : b.pcr < a.pcr ? 'text-danger' : ''}>{b.pcr}</b> at {b.t}</span>}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Call OI, put OI and PCR through the day">
        {[0, 0.5, 1].map((f) => <line key={f} x1={P.l} x2={W - P.r} y1={P.t + f * (H - P.t - P.b)} y2={P.t + f * (H - P.t - P.b)} className="stroke-border" strokeDasharray="3 3" />)}
        <path d={path('ce', oiMin, oiMax)} fill="none" className="stroke-danger" strokeWidth="2.2" />
        <path d={path('pe', oiMin, oiMax)} fill="none" className="stroke-success" strokeWidth="2.2" />
        <path d={path('pcr', pMin, pMax)} fill="none" className="stroke-foreground" strokeWidth="1.6" strokeDasharray="5 3" />
        <text x={P.l - 6} y={P.t + 8} textAnchor="end" className="fill-muted-foreground text-[10px]">{oiTxt(oiMax)}</text>
        <text x={P.l - 6} y={H - P.b} textAnchor="end" className="fill-muted-foreground text-[10px]">{oiTxt(oiMin)}</text>
        <text x={W - P.r + 6} y={P.t + 8} className="fill-muted-foreground text-[10px]">{pMax}</text>
        <text x={W - P.r + 6} y={H - P.b} className="fill-muted-foreground text-[10px]">{pMin}</text>
        {ticks.map((i) => <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[10px]">{pts[i].t}</text>)}
      </svg>
      <div className="mt-1 flex flex-wrap gap-4 text-[11px] text-muted-foreground">
        <span><span className="mr-1 inline-block h-0.5 w-4 bg-danger align-middle" />Call OI {oiTxt(a.ce)} → {oiTxt(b.ce)}</span>
        <span><span className="mr-1 inline-block h-0.5 w-4 bg-success align-middle" />Put OI {oiTxt(a.pe)} → {oiTxt(b.pe)}</span>
        <span><span className="mr-1 inline-block w-4 border-t-2 border-dashed border-foreground align-middle" />PCR (right scale)</span>
        {a.spot != null && <span>Spot {n2(a.spot)} → {n2(b.spot)}</span>}
      </div>
    </Section>
  )
}

/* ---- most-traded strikes ---- */
function VolumeLeaders({ v }) {
  if (!v) return null
  return (
    <Section title="Most traded strikes today" icon={<BarChart3 />}>
      <div className="grid grid-cols-2 gap-3">
        {[['CE', 'Calls', 'text-danger'], ['PE', 'Puts', 'text-success']].map(([k, label, c]) => (
          <div key={k}>
            <p className={cn('mb-1 text-xs font-bold', c)}>{label}</p>
            <div className="space-y-1.5">
              {(v[k] || []).map((r) => (
                <div key={r.strike} className="flex items-center justify-between gap-2 rounded-lg bg-muted/60 px-2.5 py-1.5 text-xs">
                  <span className="font-bold tabular-nums">{n2(r.strike, 2)}</span>
                  <span className="tabular-nums text-muted-foreground">vol {oiTxt(r.vol)}</span>
                  <span className={cn('tabular-nums font-semibold', tone(r.oi_chg))}>{r.oi_chg != null ? signed(r.oi_chg) : ''}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Where the fresh trading is happening now — new walls often form here. Number on the right = OI change today.</p>
    </Section>
  )
}

/* The whole Option Chain page body (sections A–D) for one underlying +
   expiry. `data` = /api/option-chain. Has its own A4 PDF button. */
export function OptionChainView({ data: d, className }) {
  const ref = useRef(null)
  if (!d) return null
  const p = d.picture || {}
  const title = `Option Chain — ${d.label} · ${d.expiry}`
  const verdictTone = d.verdict?.startsWith('Bull') ? 'bg-success text-white' : d.verdict?.startsWith('Bear') ? 'bg-danger text-white' : 'bg-primary text-primary-foreground'
  return (
    <article ref={ref} className={cn('space-y-4 lg:space-y-5', className)}>
      {/* ---- A: market picture ---- */}
      <section className="rounded-2xl bg-hero p-4 text-hero-foreground shadow-lift sm:p-6">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">Garuda Pro · Option Chain</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{d.label}</h2>
            <p className="mt-1 text-xs opacity-80">Expiry {d.expiry} · {d.dte} day{d.dte === 1 ? '' : 's'} left · lot {d.lot_size} · live Zerodha data at {String(d.as_of).slice(11, 16)}</p>
          </div>
          <span className={cn('rounded-full px-3 py-1 text-sm font-bold', verdictTone)} title={d.scorecard?.summary}>{d.verdict}{d.scorecard && <span className="ml-1.5 text-xs font-semibold opacity-90">· {d.scorecard.bull}↑ {d.scorecard.bear}↓</span>}</span>
          <div className="no-print"><PdfButton title={title} file={() => pdfFileName('Option Chain', shortName(d.label), d.expiry ? `Exp${shortDay(d.expiry).slice(0, 5)}` : '')} getElement={() => ref.current} variant="default" /></div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8 print:grid-cols-8">
          {[
            ['Spot', n2(p.spot), p.change != null ? `${p.change > 0 ? '+' : ''}${n2(p.change)} (${p.change_pct}%)` : null, p.change],
            ['India VIX', n2(p.vix), p.vix_prev != null ? `prev ${n2(p.vix_prev)}` : null],
            ['PCR', p.pcr ?? '—', p.pcr == null ? null : p.pcr > 1.1 ? 'leans bullish' : p.pcr < 0.9 ? 'leans bearish' : 'balanced'],
            ['Max pain', n2(p.max_pain, 0), p.max_pain != null && p.spot != null ? `${n2(p.max_pain - p.spot, 0)} pts from spot` : null],
            ['ATM straddle', n2(p.straddle), `strike ${n2(d.atm, 0)}`],
            ['Expected range', p.range_low != null ? `${n2(p.range_low, 0)}–${n2(p.range_high, 0)}` : '—', 'from the straddle'],
            ['ATM IV', p.atm_iv != null ? `${p.atm_iv}%` : '—', 'implied volatility'],
            ['Total OI', `${oiTxt(p.total_ce_oi)} / ${oiTxt(p.total_pe_oi)}`, 'calls / puts'],
          ].map(([k, v, note, c]) => (
            <div key={k} className="min-w-0 rounded-xl bg-white/10 px-3 py-2">
              <p className="truncate text-[11px] opacity-80">{k}</p>
              <p className="truncate text-base font-bold tabular-nums">{v}</p>
              {note && (c != null
                ? <MoveChip value={c} className="mt-0.5">{note}</MoveChip>
                : <p className="truncate text-[11px] opacity-90">{note}</p>)}
            </div>
          ))}
        </div>
      </section>

      <Scorecard sc={d.scorecard} />
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5 print:grid-cols-2">
        <Futures f={d.futures} />
        <WallShift w={d.wall_shift} />
      </div>
      <div className="grid gap-4 lg:grid-cols-12 lg:gap-5 print:grid-cols-1">
        <div className="lg:col-span-7 2xl:col-span-8"><Trail pts={d.trail} /></div>
        <div className="lg:col-span-5 2xl:col-span-4"><Premium p={d.premium} /></div>
      </div>

      {/* ---- D: support & resistance from options ---- */}
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5 print:grid-cols-2">
        {[['Resistance — call walls', d.resistance, 'danger', 'Call writers expect price to stay BELOW these strikes.'],
          ['Support — put walls', d.support, 'success', 'Put writers expect price to stay ABOVE these strikes.']].map(([t, list, c, help]) => (
          <Section key={t} title={t} icon={<ShieldHalf />}>
            <p className="mb-2 text-xs text-muted-foreground">{help}</p>
            <div className="space-y-2">
              {(list || []).map((w, i) => (
                <div key={w.strike} className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl px-3 py-2', i === 0 ? (c === 'danger' ? 'bg-danger-soft ring-1 ring-danger/40' : 'bg-success-soft ring-1 ring-success/40') : 'bg-muted/60')}>
                  <span className={cn('text-xl font-bold tabular-nums', c === 'danger' ? 'text-danger' : 'text-success')}>{n2(w.strike, 2)}</span>
                  <span className="text-xs">OI <b>{oiTxt(w.oi)}</b></span>
                  <span className="text-xs text-muted-foreground">{w.distance > 0 ? '+' : ''}{n2(w.distance, 0)} pts ({w.distance_pct}%) from spot</span>
                  <span className={cn('ml-auto flex items-center gap-1 text-xs font-semibold', w.trend === 'stronger' ? 'text-foreground' : 'text-muted-foreground')}>
                    {w.trend === 'stronger' ? <ArrowUpRight className="size-3.5" /> : w.trend === 'weaker' ? <ArrowDownRight className="size-3.5" /> : null}
                    {w.trend ? `${w.trend} today (${signed(w.oi_chg)})` : 'change from tomorrow'}
                  </span>
                </div>
              ))}
            </div>
          </Section>
        ))}
      </div>

      {/* ---- C: OI build-up ---- */}
      <Section title="OI build-up — what traders did today" icon={<Layers />}>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 print:grid-cols-4">
          {['LB', 'SB', 'SC', 'LU'].map((k) => (
            <div key={k} className={cn('rounded-xl px-3 py-2', BUILD[k][2])}>
              <p className="text-[11px] font-semibold">{BUILD[k][0]}</p>
              <p className="text-2xl font-bold tabular-nums">{d.buildup_count?.[k] ?? 0}</p>
              <p className="text-[10px] opacity-80">{{ LB: 'price ↑ + OI ↑', SB: 'price ↓ + OI ↑', SC: 'price ↑ + OI ↓', LU: 'price ↓ + OI ↓' }[k]} · strikes</p>
            </div>
          ))}
        </div>
        {!d.oi_change_ready && <p className="mt-2 text-xs text-muted-foreground">Yesterday's OI is not available yet for these contracts, so today's change cannot be shown.</p>}
        <div className="mt-4 grid gap-2 lg:grid-cols-2 print:grid-cols-2">
          {(d.readouts || []).map((r, i) => (
            <div key={i} className={cn('rounded-xl border-l-4 bg-muted/50 px-3 py-2', TONE[r.tone] || TONE.neutral)}>
              <p className="text-sm font-semibold">{r.title}</p>
              <p className="text-xs text-muted-foreground">{r.text}</p>
            </div>
          ))}
        </div>
        {d.movers?.length > 0 && (
          <div className="mt-4 overflow-x-auto">
            <p className="mb-1 text-xs font-semibold text-muted-foreground">Biggest OI changes today</p>
            <table className="w-full min-w-[520px] text-xs print:min-w-0">
              <thead><tr className="text-left text-muted-foreground [&>th]:py-1 [&>th]:font-medium"><th>Strike</th><th>OI change</th><th>Premium</th><th>What it means</th></tr></thead>
              <tbody>
                {d.movers.map((m, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="py-1.5 font-bold tabular-nums">{n2(m.strike, 2)} <span className={m.side === 'CE' ? 'text-danger' : 'text-success'}>{m.side}</span></td>
                    <td className={cn('tabular-nums font-semibold', tone(m.oi_chg))}>{signed(m.oi_chg)} {m.oi_chg_pct != null && <span className="text-muted-foreground">({m.oi_chg_pct > 0 ? '+' : ''}{m.oi_chg_pct}%)</span>}</td>
                    <td className={cn('tabular-nums', tone(m.chg_pct))}>{m.chg_pct != null ? `${m.chg_pct > 0 ? '+' : ''}${m.chg_pct}%` : '—'}</td>
                    <td>{m.buildup ? <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-semibold', BUILD[m.buildup][2])}>{m.meaning}</span> : m.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <VolumeLeaders v={d.volume} />

      {/* ---- B: the chain ---- */}
      <Section title="Option chain" icon={<Activity />} aside={<Badge variant="butter"><Sigma className="mr-1 inline size-3" />{(d.rows || []).length} strikes around ATM</Badge>}>
        <ChainTable d={d} />
      </Section>
    </article>
  )
}

import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/* Financial charts in plain SVG (no chart library), light colours from the theme tokens
   (owner, 18 Dec 2026: "beautiful statistics … light colours"). Data comes in as props only.
   Green / red only for up / down, profit / loss, target / stop — the owner's colour rule. */

const inr = (v, d = 2) => (v == null || Number.isNaN(v) ? '—' : `₹${Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })}`)
const day = (t) => (t ? new Date(`${String(t).slice(0, 10)}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }) : '')

function useWidth(fallback = 640) {
  const ref = useRef(null)
  const [w, setW] = useState(fallback)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

const LINE_TONE = {
  danger: 'stroke-danger', success: 'stroke-success', muted: 'stroke-muted-foreground', foreground: 'stroke-foreground', info: 'stroke-info',
}
const FILL_TONE = {
  danger: 'fill-danger', success: 'fill-success', muted: 'fill-muted-foreground', foreground: 'fill-foreground', info: 'fill-info',
}
/* series colour classes written out in full so Tailwind keeps them */
export const SERIES = {
  'chart-1': { s: 'stroke-chart-1', f: 'fill-chart-1', b: 'bg-chart-1' },
  'chart-2': { s: 'stroke-chart-2', f: 'fill-chart-2', b: 'bg-chart-2' },
  'chart-3': { s: 'stroke-chart-3', f: 'fill-chart-3', b: 'bg-chart-3' },
  'chart-4': { s: 'stroke-chart-4', f: 'fill-chart-4', b: 'bg-chart-4' },
  'chart-5': { s: 'stroke-chart-5', f: 'fill-chart-5', b: 'bg-chart-5' },
  'chart-6': { s: 'stroke-chart-6', f: 'fill-chart-6', b: 'bg-chart-6' },
}
const DOT_TONE = {
  danger: 'bg-danger', success: 'bg-success', muted: 'bg-muted-foreground', foreground: 'bg-foreground', info: 'bg-info',
}

/* Price chart: candles or a soft area line, with level lines (stop, buy, targets) and a bought-on marker.
   candles [{t,o,h,l,c}] · levels [{value,label,tone,dash}] · marker {t,label} */
export function PriceChart({ candles = [], levels = [], marker, mode = 'candle', height = 300, className }) {
  const [ref, W] = useWidth()
  const [hov, setHov] = useState(null)
  const P = { l: 8, r: 118, t: 14, b: 26 }
  const iw = W - P.l - P.r, ih = height - P.t - P.b
  const n = candles.length
  const g = useMemo(() => {
    if (!n) return null
    const lows = candles.map((x) => x.l), highs = candles.map((x) => x.h)
    let lo = Math.min(...lows), hi = Math.max(...highs)
    const span = hi - lo || hi * 0.1
    const shown = levels.filter((v) => v.value > 0 && v.value >= lo - span * 0.35 && v.value <= hi + span * 0.35)
    shown.forEach((v) => { lo = Math.min(lo, v.value); hi = Math.max(hi, v.value) })
    const pad = (hi - lo) * 0.06
    lo -= pad; hi += pad
    return { lo, hi, shown, off: levels.filter((v) => v.value > 0 && !shown.includes(v)) }
  }, [candles, levels, n])
  if (!g) return <div ref={ref} className={cn('grid h-40 place-items-center text-sm text-muted-foreground', className)}>No price history yet.</div>
  const x = (i) => P.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw)
  const y = (v) => P.t + (1 - (v - g.lo) / (g.hi - g.lo)) * ih
  const bw = Math.max(1.5, Math.min(9, (iw / n) * 0.62))
  const ticks = 4
  const yt = Array.from({ length: ticks + 1 }, (_, k) => g.lo + ((g.hi - g.lo) * k) / ticks)
  const xt = (iw < 420 ? [0, n - 1] : [0, Math.floor(n / 3), Math.floor((2 * n) / 3), n - 1]).filter((v, i, a) => a.indexOf(v) === i)
  const mi = marker ? candles.findIndex((c) => c.t >= String(marker.t).slice(0, 10)) : -1
  const line = candles.map((c, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(c.c).toFixed(1)}`).join('')
  const area = `${line}L${x(n - 1).toFixed(1)},${P.t + ih}L${x(0).toFixed(1)},${P.t + ih}Z`
  const last = candles[n - 1]
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    setHov(Math.max(0, Math.min(n - 1, Math.round(((px - P.l) / iw) * (n - 1)))))
  }
  // keep level labels apart
  const labs = [...g.shown].sort((a, b) => b.value - a.value).map((v) => ({ ...v, yy: y(v.value) }))
  for (let i = 1; i < labs.length; i++) if (labs[i].yy - labs[i - 1].yy < 15) labs[i].yy = labs[i - 1].yy + 15
  const h = hov != null ? candles[hov] : null
  return (
    <div ref={ref} className={cn('relative w-full select-none', className)}>
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} role="img" aria-label="Price chart"
        onMouseMove={onMove} onMouseLeave={() => setHov(null)} onTouchStart={(e) => onMove(e.touches[0] ? { ...e, clientX: e.touches[0].clientX, currentTarget: e.currentTarget } : e)}>
        <defs>
          <linearGradient id="pc-area" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" className="[stop-color:hsl(var(--chart-1))]" stopOpacity="0.22" />
            <stop offset="100%" className="[stop-color:hsl(var(--chart-1))]" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {yt.map((v) => (
          <g key={v}>
            <line x1={P.l} x2={P.l + iw} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth="1" />
            <text x={P.l + iw + 6} y={y(v) + 3} className="fill-muted-foreground text-[10px] tabular-nums">{Math.round(v).toLocaleString('en-IN')}</text>
          </g>
        ))}
        {xt.map((i) => <text key={i} x={x(i)} y={height - 8} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} className="fill-muted-foreground text-[10px]">{day(candles[i].t)}</text>)}
        {mi >= 0 && (
          <g>
            <line x1={x(mi)} x2={x(mi)} y1={P.t} y2={P.t + ih} className="stroke-info" strokeWidth="1.5" strokeDasharray="3 3" />
            <rect x={Math.min(Math.max(x(mi) - 34, P.l), P.l + iw - 68)} y={P.t} width="68" height="16" rx="8" className="fill-info-soft" />
            <text x={Math.min(Math.max(x(mi), P.l + 34), P.l + iw - 34)} y={P.t + 11} textAnchor="middle" className="fill-info text-[10px] font-semibold">{marker.label || 'Bought'}</text>
          </g>
        )}
        {mode === 'area' ? (
          <>
            <path d={area} fill="url(#pc-area)" />
            <path d={line} fill="none" className="stroke-chart-1" strokeWidth="2" strokeLinejoin="round" />
          </>
        ) : candles.map((c, i) => {
          const up = c.c >= c.o
          const top = y(Math.max(c.o, c.c)), bot = y(Math.min(c.o, c.c))
          return (
            <g key={c.t} className={up ? 'stroke-success' : 'stroke-danger'} opacity="0.85">
              <line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} strokeWidth="1" />
              <rect x={x(i) - bw / 2} y={top} width={bw} height={Math.max(1, bot - top)} rx="1"
                className={up ? 'fill-success-soft' : 'fill-danger/70'} strokeWidth="1" />
            </g>
          )
        })}
        {g.shown.map((v) => (
          <line key={v.label} x1={P.l} x2={P.l + iw} y1={y(v.value)} y2={y(v.value)} className={LINE_TONE[v.tone] || LINE_TONE.muted}
            strokeWidth={v.tone === 'muted' ? 1 : 1.5} strokeDasharray={v.dash === false ? undefined : v.tone === 'muted' ? '2 4' : '6 4'} opacity="0.9" />
        ))}
        {labs.map((v) => (
          <g key={v.label}>
            <rect x={P.l + iw + 40} y={v.yy - 8} width={P.r - 42} height="16" rx="8" className="fill-card stroke-border" strokeWidth="1" />
            <circle cx={P.l + iw + 49} cy={v.yy} r="3" className={FILL_TONE[v.tone] || FILL_TONE.muted} />
            <text x={P.l + iw + 56} y={v.yy + 3.5} className="fill-foreground text-[10px] tabular-nums">{v.label} {Math.round(v.value).toLocaleString('en-IN')}</text>
          </g>
        ))}
        <circle cx={x(n - 1)} cy={y(last.c)} r="4" className="fill-chart-1 stroke-card" strokeWidth="2" />
        {h && (
          <g pointerEvents="none">
            <line x1={x(hov)} x2={x(hov)} y1={P.t} y2={P.t + ih} className="stroke-muted-foreground" strokeWidth="1" opacity="0.6" />
            <circle cx={x(hov)} cy={y(h.c)} r="4" className="fill-card stroke-chart-1" strokeWidth="2" />
          </g>
        )}
      </svg>
      {h && (
        <div className="pointer-events-none absolute top-2 rounded-xl border border-border bg-card/95 px-2.5 py-1.5 text-[11px] tabular-nums shadow-sm"
          style={{ left: Math.min(Math.max(x(hov) - 70, 4), W - P.r - 150) }}>
          <div className="font-semibold">{day(h.t)}</div>
          <div className="text-muted-foreground">O {inr(h.o)} · H {inr(h.h)}</div>
          <div className="text-muted-foreground">L {inr(h.l)} · C <b className="text-foreground">{inr(h.c)}</b></div>
        </div>
      )}
      {g.off.length > 0 && (
        <p className="mt-1 flex flex-wrap gap-x-3 text-[11px] text-muted-foreground tabular-nums">
          {g.off.map((v) => <span key={v.label} className="flex items-center gap-1"><span className={cn('size-2 rounded-full', DOT_TONE[v.tone] || DOT_TONE.muted)} />{v.label} {inr(v.value)} {v.value > g.hi ? '(above the chart)' : '(below the chart)'}</span>)}
        </p>
      )}
    </div>
  )
}

/* Lines on a 0–100 scale with the 50 line and soft zones (momentum).
   data [{t, …keys}] · series [{key,label,cls:'chart-1'}] */
export function MomentumLines({ data = [], series = [], height = 190, className }) {
  const [ref, W] = useWidth()
  const [hov, setHov] = useState(null)
  const P = { l: 8, r: 64, t: 10, b: 22 }
  const iw = W - P.l - P.r, ih = height - P.t - P.b, n = data.length
  if (!n) return <div ref={ref} className="h-24" />
  const x = (i) => P.l + (n === 1 ? iw / 2 : (i / (n - 1)) * iw)
  const y = (v) => P.t + (1 - v / 100) * ih
  const path = (k) => data.map((d, i) => (d[k] == null ? null : [x(i), y(d[k])])).filter(Boolean).map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('')
  const lastOf = (k) => { for (let i = n - 1; i >= 0; i--) if (data[i][k] != null) return [i, data[i][k]]; return null }
  const ends = series.map((s) => ({ ...s, e: lastOf(s.key) })).filter((s) => s.e).sort((a, b) => b.e[1] - a.e[1]).map((s) => ({ ...s, yy: y(s.e[1]) }))
  for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 13) ends[i].yy = ends[i - 1].yy + 13
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    setHov(Math.max(0, Math.min(n - 1, Math.round(((((e.clientX - r.left) / r.width) * W - P.l) / iw) * (n - 1)))))
  }
  const h = hov != null ? data[hov] : null
  return (
    <div ref={ref} className={cn('relative w-full select-none', className)}>
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} role="img" aria-label="Momentum lines" onMouseMove={onMove} onMouseLeave={() => setHov(null)}>
        <rect x={P.l} y={y(100)} width={iw} height={y(50) - y(100)} className="fill-success-soft" opacity="0.55" />
        <rect x={P.l} y={y(50)} width={iw} height={y(0) - y(50)} className="fill-muted" opacity="0.7" />
        <line x1={P.l} x2={P.l + iw} y1={y(50)} y2={y(50)} className="stroke-muted-foreground" strokeDasharray="4 4" strokeWidth="1" />
        {[0, 50, 100].map((v) => <text key={v} x={P.l + 4} y={y(v) + (v === 100 ? 10 : v === 0 ? -3 : -3)} className="fill-muted-foreground text-[9px]">{v}</text>)}
        <text x={P.l + iw - 4} y={y(50) - 4} textAnchor="end" className="fill-muted-foreground text-[9px]">50</text>
        {series.map((s) => <path key={s.key} d={path(s.key)} fill="none" className={SERIES[s.cls].s} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />)}
        {ends.map((s) => (
          <g key={s.key}>
            <circle cx={x(s.e[0])} cy={y(s.e[1])} r="3.5" className={cn(SERIES[s.cls].f, 'stroke-card')} strokeWidth="1.5" />
            <text x={P.l + iw + 8} y={s.yy + 3.5} className="fill-foreground text-[10px] tabular-nums">{s.label} {s.e[1].toFixed(1)}</text>
          </g>
        ))}
        {[0, n - 1].map((i) => <text key={i} x={x(i)} y={height - 6} textAnchor={i ? 'end' : 'start'} className="fill-muted-foreground text-[10px]">{day(data[i].t)}</text>)}
        {h && <line x1={x(hov)} x2={x(hov)} y1={P.t} y2={P.t + ih} className="stroke-muted-foreground" strokeWidth="1" opacity="0.6" pointerEvents="none" />}
      </svg>
      {h && (
        <div className="pointer-events-none absolute top-1 rounded-xl border border-border bg-card/95 px-2.5 py-1.5 text-[11px] tabular-nums shadow-sm" style={{ left: Math.min(Math.max(x(hov) - 60, 4), W - 150) }}>
          <div className="font-semibold">{day(h.t)}</div>
          {series.map((s) => <div key={s.key} className="flex items-center gap-1.5"><span className={cn('size-2 rounded-full', SERIES[s.cls].b)} />{s.label} {h[s.key] == null ? '—' : h[s.key].toFixed(1)}</div>)}
        </div>
      )}
      <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
        {series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><span className={cn('h-0.5 w-4 rounded-full', SERIES[s.cls].b)} />{s.label}</span>)}
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-success-soft" />above 50 = buying side</span>
      </div>
    </div>
  )
}

/* A trade on one line: stop → buy → 1:1 → 1:3 → 1:5, with today's price on it. */
export function TradeLadder({ stop, entry, steps = [], price, entryLabel = 'Buy', className }) {
  const pts = [stop, entry, ...steps.map((s) => s.value), price].filter((v) => v != null)
  if (pts.length < 3 || !(entry > stop)) return null
  const lo = Math.min(...pts), hi = Math.max(...pts)
  const pos = (v) => `${((v - lo) / (hi - lo || 1)) * 100}%`
  const up = price != null && price >= entry
  return (
    <div className={cn('pt-7 pb-9', className)}>
      <div className="relative h-2.5 rounded-full bg-muted">
        <div className="absolute inset-y-0 rounded-l-full bg-danger-soft" style={{ left: pos(stop), width: `calc(${pos(entry)} - ${pos(stop)})` }} />
        <div className="absolute inset-y-0 rounded-r-full bg-success-soft" style={{ left: pos(entry), right: `calc(100% - ${pos(Math.max(...steps.map((s) => s.value), entry))})` }} />
        {[{ value: stop, label: 'Stop', tone: 'text-danger' }, { value: entry, label: entryLabel, tone: 'text-foreground' }, ...steps].map((s) => (
          <div key={s.label} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: pos(s.value) }}>
            <div className="size-3 rounded-full border-2 border-card bg-muted-foreground" />
            <div className={cn('absolute left-1/2 top-4 -translate-x-1/2 whitespace-nowrap text-center text-[10px] leading-tight tabular-nums', s.tone || 'text-muted-foreground')}>
              <div className="font-semibold">{s.label}</div><div>{Math.round(s.value).toLocaleString('en-IN')}</div>
            </div>
          </div>
        ))}
        {price != null && (
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: pos(price) }}>
            <div className={cn('size-4 rounded-full border-2 border-card shadow', up ? 'bg-success' : 'bg-danger')} />
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-card px-2 py-0.5 text-[10px] font-semibold tabular-nums shadow-sm">Now {Math.round(price).toLocaleString('en-IN')}</div>
          </div>
        )}
      </div>
    </div>
  )
}

/* Where the price sits between two ends (52-week low → high). */
export function RangeBar({ low, high, value, lowLabel = 'Low', highLabel = 'High', className }) {
  if (!(high > low) || value == null) return null
  const p = Math.max(0, Math.min(100, ((value - low) / (high - low)) * 100))
  return (
    <div className={cn('space-y-1', className)}>
      <div className="relative h-2 rounded-full bg-gradient-to-r from-danger-soft via-muted to-success-soft">
        <div className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-chart-1 shadow" style={{ left: `${p}%` }} />
      </div>
      <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums"><span>{lowLabel} {inr(low)}</span><span>{Math.round(p)}% of the range</span><span>{highLabel} {inr(high)}</span></div>
    </div>
  )
}

/* Result at expiry across prices: profit area green, loss area red, today's price marked. points [{x, y}] */
export function PayoffChart({ points = [], spot, height = 120, className }) {
  const [ref, W] = useWidth(300)
  if (points.length < 2) return <div ref={ref} />
  const P = { l: 4, r: 4, t: 8, b: 18 }
  const iw = W - P.l - P.r, ih = height - P.t - P.b
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y)
  const x0 = Math.min(...xs), x1 = Math.max(...xs)
  let y0 = Math.min(0, ...ys), y1 = Math.max(0, ...ys)
  const pad = (y1 - y0) * 0.08 || 1; y0 -= pad; y1 += pad
  const X = (v) => P.l + ((v - x0) / (x1 - x0)) * iw
  const Y = (v) => P.t + (1 - (v - y0) / (y1 - y0)) * ih
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('')
  const z = Y(0)
  const fill = `${d}L${X(x1)},${z}L${X(x0)},${z}Z`
  return (
    <div ref={ref} className={cn('w-full', className)}>
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} role="img" aria-label="Result at expiry">
        <defs>
          <clipPath id={`pf-up-${W}`}><rect x="0" y="0" width={W} height={z} /></clipPath>
          <clipPath id={`pf-dn-${W}`}><rect x="0" y={z} width={W} height={height - z} /></clipPath>
        </defs>
        <path d={fill} className="fill-success-soft" clipPath={`url(#pf-up-${W})`} />
        <path d={fill} className="fill-danger-soft" clipPath={`url(#pf-dn-${W})`} />
        <line x1={P.l} x2={P.l + iw} y1={z} y2={z} className="stroke-border" />
        <path d={d} fill="none" className="stroke-foreground" strokeWidth="1.75" strokeLinejoin="round" />
        {spot != null && <line x1={X(spot)} x2={X(spot)} y1={P.t} y2={P.t + ih} className="stroke-info" strokeDasharray="3 3" />}
        <text x={P.l} y={height - 4} className="fill-muted-foreground text-[9px] tabular-nums">{Math.round(x0).toLocaleString('en-IN')}</text>
        {spot != null && <text x={X(spot)} y={height - 4} textAnchor="middle" className="fill-info text-[9px] font-semibold">today {Math.round(spot).toLocaleString('en-IN')}</text>}
        <text x={P.l + iw} y={height - 4} textAnchor="end" className="fill-muted-foreground text-[9px] tabular-nums">{Math.round(x1).toLocaleString('en-IN')}</text>
      </svg>
    </div>
  )
}

/* 100% stacked rows (one per period), e.g. who holds the shares each quarter.
   rows [{label, values:{key:pct}}] · groups [{key,label,cls}] (cls = 'chart-1'… or 'muted') */
const GROUP_BG = { ...Object.fromEntries(Object.entries(SERIES).map(([k, v]) => [k, v.b])), muted: 'bg-muted-foreground/50' }
export function ShareStack({ rows = [], groups = [], className }) {
  const [hov, setHov] = useState(null)
  if (!rows.length) return null
  return (
    <div className={cn('space-y-1.5', className)}>
      {rows.map((r, i) => (
        <div key={r.label} className="grid grid-cols-[4.5rem_1fr] items-center gap-2" onMouseLeave={() => setHov(null)}>
          <span className="text-[11px] tabular-nums text-muted-foreground">{r.label}</span>
          <div className="flex h-5 gap-[2px] overflow-hidden rounded-md">
            {groups.filter((g) => (r.values[g.key] || 0) > 0).map((g) => (
              <div key={g.key} className={cn('h-full first:rounded-l-md last:rounded-r-md', GROUP_BG[g.cls] || GROUP_BG.muted, hov && (hov.i !== i || hov.k !== g.key) && 'opacity-60')}
                style={{ width: `${r.values[g.key]}%` }} onMouseEnter={() => setHov({ i, k: g.key })}
                title={`${r.label} · ${g.label} ${r.values[g.key].toFixed(2)}%`} />
            ))}
          </div>
        </div>
      ))}
      <p className="h-4 text-[11px] tabular-nums text-muted-foreground">
        {hov ? `${rows[hov.i].label} · ${groups.find((g) => g.key === hov.k)?.label} ${rows[hov.i].values[hov.k].toFixed(2)}%` : 'Touch or hover a part of a bar for its share.'}
      </p>
    </div>
  )
}

/* Grouped columns on one ₹ / number axis with values on top. data [{label, …keys}] · series [{key,label,cls}] */
export function ColumnBars({ data = [], series = [], height = 150, fmt = (v) => Math.round(v).toLocaleString('en-IN'), className }) {
  const [ref, W] = useWidth(320)
  const [hov, setHov] = useState(null)
  if (!data.length) return <div ref={ref} />
  const P = { l: 4, r: 4, t: 16, b: 18 }
  const iw = W - P.l - P.r, ih = height - P.t - P.b
  const vals = data.flatMap((d) => series.map((s) => d[s.key]).filter((v) => v != null))
  const hi = Math.max(0, ...vals), lo = Math.min(0, ...vals)
  const Y = (v) => P.t + (1 - (v - lo) / (hi - lo || 1)) * ih
  const gw = iw / data.length, bw = Math.min(28, (gw * 0.7) / series.length)
  const showVal = series.length === 1 || W > 420
  return (
    <div ref={ref} className={cn('relative w-full select-none', className)}>
      <svg width={W} height={height} viewBox={`0 0 ${W} ${height}`} role="img" aria-label={series.map((s) => s.label).join(' and ')} onMouseLeave={() => setHov(null)}>
        <line x1={P.l} x2={P.l + iw} y1={Y(0)} y2={Y(0)} className="stroke-border" />
        {data.map((d, i) => {
          const x0 = P.l + gw * i + (gw - bw * series.length - 2 * (series.length - 1)) / 2
          return (
            <g key={d.label} onMouseEnter={() => setHov(i)}>
              <rect x={P.l + gw * i} y={P.t} width={gw} height={ih} fill="transparent" />
              {series.map((s, k) => {
                const v = d[s.key]
                if (v == null) return null
                const y1 = Y(Math.max(0, v)), y2 = Y(Math.min(0, v))
                const neg = v < 0
                return (
                  <g key={s.key}>
                    <rect x={x0 + k * (bw + 2)} y={y1} width={bw} height={Math.max(1, y2 - y1)} rx="3"
                      className={neg ? 'fill-danger/70' : SERIES[s.cls]?.f} opacity={hov == null || hov === i ? 1 : 0.55} />
                    {showVal && <text x={x0 + k * (bw + 2) + bw / 2} y={neg ? y2 + 10 : y1 - 4} textAnchor="middle" className="fill-foreground text-[9px] tabular-nums">{fmt(v)}</text>}
                  </g>
                )
              })}
              <text x={P.l + gw * i + gw / 2} y={height - 4} textAnchor="middle" className="fill-muted-foreground text-[10px]">{d.label}</text>
            </g>
          )
        })}
      </svg>
      {hov != null && !showVal && (
        <div className="pointer-events-none absolute top-0 rounded-lg border border-border bg-card/95 px-2 py-1 text-[11px] tabular-nums shadow-sm" style={{ left: Math.min(P.l + gw * hov, W - 130) }}>
          <b>{data[hov].label}</b>{series.map((s) => <div key={s.key}>{s.label} {data[hov][s.key] == null ? '—' : fmt(data[hov][s.key])}</div>)}
        </div>
      )}
      {series.length > 1 && (
        <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
          {series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><span className={cn('size-2.5 rounded-sm', SERIES[s.cls]?.b)} />{s.label}</span>)}
        </div>
      )}
    </div>
  )
}

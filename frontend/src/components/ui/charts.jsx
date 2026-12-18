import { useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/* Small SVG charts (no chart library), ported from the old app's Charts.jsx.
   Colours are TONES that map to the theme tokens, never raw hex:
   coral · primary · ink · sand · muted · success · danger. */
const TONE = {
  coral: { s: 'stroke-coral', f: 'fill-coral', b: 'bg-coral', t: 'text-coral' },
  primary: { s: 'stroke-primary', f: 'fill-primary', b: 'bg-primary', t: 'text-primary' },
  ink: { s: 'stroke-ink', f: 'fill-ink', b: 'bg-ink', t: 'text-ink' },
  sand: { s: 'stroke-sand', f: 'fill-sand', b: 'bg-sand', t: 'text-sand' },
  muted: { s: 'stroke-muted-foreground', f: 'fill-muted-foreground', b: 'bg-muted-foreground', t: 'text-muted-foreground' },
  success: { s: 'stroke-success', f: 'fill-success', b: 'bg-success', t: 'text-success' },
  danger: { s: 'stroke-danger', f: 'fill-danger', b: 'bg-danger', t: 'text-danger' },
  'chart-1': { s: 'stroke-chart-1', f: 'fill-chart-1', b: 'bg-chart-1', t: 'text-chart-1' },
  'chart-2': { s: 'stroke-chart-2', f: 'fill-chart-2', b: 'bg-chart-2', t: 'text-chart-2' },
  'chart-3': { s: 'stroke-chart-3', f: 'fill-chart-3', b: 'bg-chart-3', t: 'text-chart-3' },
  'chart-4': { s: 'stroke-chart-4', f: 'fill-chart-4', b: 'bg-chart-4', t: 'text-chart-4' },
  'chart-5': { s: 'stroke-chart-5', f: 'fill-chart-5', b: 'bg-chart-5', t: 'text-chart-5' },
  'chart-6': { s: 'stroke-chart-6', f: 'fill-chart-6', b: 'bg-chart-6', t: 'text-chart-6' },
}
export const toneBg = (t) => (TONE[t] || TONE.muted).b

export function Donut({ segments, size = 150, thickness = 24, centerTop, centerBottom, className }) {
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0) || 1
  const R = size / 2, r = R - thickness / 2
  const circ = 2 * Math.PI * r
  let acc = 0
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={R} cy={R} r={r} fill="none" className="stroke-muted" strokeWidth={thickness} />
        <g transform={`rotate(-90 ${R} ${R})`}>
          {segments.map((s, i) => {
            const dash = (Math.max(0, s.value) / total) * circ
            const el = <circle key={i} cx={R} cy={R} r={r} fill="none" className={(TONE[s.tone] || TONE.muted).s} strokeWidth={thickness} strokeDasharray={`${dash} ${circ - dash}`} strokeDashoffset={-acc} />
            acc += dash
            return el
          })}
        </g>
      </svg>
      {(centerTop || centerBottom) && (
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            {centerTop && <div className="text-[11px] text-muted-foreground">{centerTop}</div>}
            {centerBottom && <div className="text-base font-bold">{centerBottom}</div>}
          </div>
        </div>
      )}
    </div>
  )
}

export function ChartLegend({ items, className }) {
  return (
    <div className={cn('flex flex-wrap gap-x-4 gap-y-1.5', className)}>
      {items.map((it, i) => (
        <span key={i} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <i className={cn('size-2.5 rounded-sm', toneBg(it.tone))} />
          {it.label}{it.value != null && <b className="text-foreground"> {it.value}</b>}
        </span>
      ))}
    </div>
  )
}

/* Monotone cubic (Fritsch–Carlson): smooth, and never overshoots below zero. */
function monotonePath(pts) {
  const n = pts.length
  if (n < 2) return ''
  if (n === 2) return `M${pts[0].x} ${pts[0].y} L${pts[1].x} ${pts[1].y}`
  const dx = [], m = [], t = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x
    m[i] = dx[i] === 0 ? 0 : (pts[i + 1].y - pts[i].y) / dx[i]
  }
  t[0] = m[0]
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) t[i] = 0
    else { const w1 = 2 * dx[i] + dx[i - 1], w2 = dx[i] + 2 * dx[i - 1]; t[i] = (w1 + w2) / (w1 / m[i - 1] + w2 / m[i]) }
  }
  t[n - 1] = m[n - 2]
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += ` C${(pts[i].x + h).toFixed(1)} ${(pts[i].y + t[i] * h).toFixed(1)} ${(pts[i + 1].x - h).toFixed(1)} ${(pts[i + 1].y - t[i + 1] * h).toFixed(1)} ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`
  }
  return d
}

/* Multi-line growth chart. data = [{label, ...keys}],
   series = [{ name, key, tone, area? }]. Hover / touch shows any point.
   `zero={false}` fits the y-axis to the data (for lines that never go near 0,
   like an index starting at 100); `hint` replaces the small help text. */
export function GrowthChart({ data, series, height = 250, fmtY = (v) => Math.round(v), zero = true, hint = '· touch or hover for any year', className }) {
  const [hover, setHover] = useState(null)
  const wrapRef = useRef(null)
  if (!data || data.length < 2) return null
  const W = 660, H = height, padL = 62, padR = 18, padT = 18, padB = 30
  const vals = data.flatMap((d) => series.map((s) => d[s.key])).filter((v) => v != null)
  const top = Math.max(1, ...vals), low = Math.min(...vals)
  const minV = zero ? 0 : low - (top - low) * 0.08
  const maxV = zero ? top * 1.08 : top + (top - low) * 0.08 + (top === low ? 1 : 0)
  const x = (i) => padL + (i / (data.length - 1)) * (W - padL - padR)
  const y = (v) => padT + (1 - (v - minV) / (maxV - minV)) * (H - padT - padB)
  const uid = series.map((s) => s.key).join('-') + data.length
  const pick = (clientX) => {
    const el = wrapRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const frac = (((clientX - rect.left) / rect.width) * W - padL) / (W - padL - padR)
    setHover(Math.max(0, Math.min(data.length - 1, Math.round(frac * (data.length - 1)))))
  }
  const h = hover != null ? data[hover] : null
  const hx = hover != null ? x(hover) : 0
  const tipLeft = (hx / W) * 100
  const flip = tipLeft > 62
  return (
    <div ref={wrapRef} className={cn('relative w-full', className)}
      onMouseMove={(e) => pick(e.clientX)} onMouseLeave={() => setHover(null)}
      onTouchStart={(e) => e.touches[0] && pick(e.touches[0].clientX)} onTouchMove={(e) => e.touches[0] && pick(e.touches[0].clientX)} onTouchEnd={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
        <defs>
          {series.map((s, si) => (
            <linearGradient key={si} id={`g-${uid}-${si}`} x1="0" y1="0" x2="0" y2="1" className={(TONE[s.tone] || TONE.muted).t}>
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.34" />
              <stop offset="60%" stopColor="currentColor" stopOpacity="0.08" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {Array.from({ length: 5 }).map((_, i) => {
          const v = minV + ((maxV - minV) * i) / 4, yy = y(v)
          return (
            <g key={i}>
              <line x1={padL} x2={W - padR} y1={yy} y2={yy} className="stroke-border" strokeWidth="0.8" strokeDasharray="3 5" />
              <text x={padL - 9} y={yy + 3.5} textAnchor="end" fontSize="10.5" className="fill-muted-foreground">{fmtY(v)}</text>
            </g>
          )
        })}
        {[...new Set([0, Math.round((data.length - 1) / 2), data.length - 1])].map((i) => (
          <text key={i} x={x(i)} y={H - 9} textAnchor="middle" fontSize="10.5" className={hover === i ? 'fill-foreground font-bold' : 'fill-muted-foreground'}>{data[i].label}</text>
        ))}
        {series.map((s, si) => {
          if (!s.area) return null
          const line = monotonePath(data.map((d, i) => ({ x: x(i), y: y(d[s.key] || 0) })))
          return <path key={'a' + si} d={`${line} L${x(data.length - 1).toFixed(1)} ${y(minV).toFixed(1)} L${x(0).toFixed(1)} ${y(minV).toFixed(1)} Z`} fill={`url(#g-${uid}-${si})`} />
        })}
        {series.map((s, si) => (
          <path key={'l' + si} d={monotonePath(data.map((d, i) => ({ x: x(i), y: y(d[s.key] || 0) })))} fill="none"
            className={(TONE[s.tone] || TONE.muted).s} strokeWidth={s.area ? 2.8 : 2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={s.area ? undefined : '6 4'} />
        ))}
        {series.map((s, si) => (
          <circle key={'e' + si} cx={x(data.length - 1)} cy={y(data[data.length - 1][s.key] || 0)} r="4" className={cn('fill-card', (TONE[s.tone] || TONE.muted).s)} strokeWidth="2.4" />
        ))}
        {h && (
          <g pointerEvents="none">
            <line x1={hx} x2={hx} y1={padT} y2={H - padB} className="stroke-foreground/40" strokeWidth="1" strokeDasharray="4 4" />
            {series.map((s, si) => <circle key={'h' + si} cx={hx} cy={y(h[s.key] || 0)} r="4.5" className={cn('fill-card', (TONE[s.tone] || TONE.muted).s)} strokeWidth="2.6" />)}
          </g>
        )}
      </svg>
      {h && (
        <div className="pointer-events-none absolute top-2 z-10 min-w-36 rounded-xl border border-border bg-card px-3 py-2 shadow-lift"
          style={{ [flip ? 'right' : 'left']: `${flip ? 100 - tipLeft : tipLeft}%`, transform: `translateX(${flip ? '-' : ''}12px)` }}>
          <div className="mb-1 text-[11px] text-muted-foreground">{h.label}</div>
          {series.map((s, si) => (
            <div key={si} className="flex items-center gap-2 whitespace-nowrap text-xs">
              <i className={cn('size-2 rounded-sm', toneBg(s.tone))} />
              <span className="text-muted-foreground">{s.name}</span>
              <b className="ml-auto">{fmtY(h[s.key] || 0)}</b>
            </div>
          ))}
        </div>
      )}
      <div className="mt-1 flex flex-wrap justify-center gap-4">
        {series.map((s, si) => (
          <span key={si} className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <i className={cn('h-[3px] w-3.5 rounded', toneBg(s.tone))} />{s.name}
          </span>
        ))}
        {hint && <span className="text-[11px] text-muted-foreground/80">{hint}</span>}
      </div>
    </div>
  )
}

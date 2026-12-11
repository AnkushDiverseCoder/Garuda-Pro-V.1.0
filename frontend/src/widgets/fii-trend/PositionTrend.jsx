import { useState } from 'react'
import { TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton } from '@/components/ui'
import { niceDate } from '@/components/common'

import { useFiiDii } from '@/hooks/useFlows'

const LINES = [
  { key: 'FII', label: 'FII', stroke: 'stroke-coral', dot: 'bg-coral' },
  { key: 'Client', label: 'Retail & HNI', stroke: 'stroke-ink', dot: 'bg-ink' },
  { key: 'DII', label: 'DII', stroke: 'stroke-primary', dot: 'bg-primary' },
  { key: 'Pro', label: 'Pro', stroke: 'stroke-muted-foreground', dot: 'bg-muted-foreground' },
]

/* Last 20 days: what share of each group's index-futures positions are buys.
   Above the dashed 50 line = more buys than sells. */
export function PositionTrend({ date = '', className }) {
  const { trend, state } = useFiiDii(date)
  const [hidden, setHidden] = useState({ Pro: true })
  if (trend.length < 2) return state === 'loading' ? <Skeleton className={cn('h-72 w-full rounded-3xl', className)} /> : null
  const W = 720, H = 220, L = 34, R = 10, T = 10, B = 26
  const x = (i) => L + (i / (trend.length - 1)) * (W - L - R)
  const y = (v) => T + (1 - v / 100) * (H - T - B)
  const last = trend[trend.length - 1]
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-2">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><TrendingUp className="size-5" />Index-futures buy share, last {trend.length} days</h3>
        <div className="flex flex-wrap gap-1.5 sm:ml-auto">
          {LINES.map((l) => (
            <button key={l.key} type="button" aria-pressed={!hidden[l.key]} onClick={() => setHidden((h) => ({ ...h, [l.key]: !h[l.key] }))}
              className={cn('flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold transition-opacity', hidden[l.key] && 'opacity-40')}>
              <i className={cn('size-2.5 rounded-full', l.dot)} />{l.label} <span className="tabular-nums text-muted-foreground">{last[l.key]?.fut_long_pct?.toFixed(0)}%</span>
            </button>
          ))}
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Index futures buy share by group over the last days">
        {[0, 25, 50, 75, 100].map((g) => (
          <g key={g}>
            <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} className={g === 50 ? 'stroke-foreground/40' : 'stroke-border'} strokeDasharray={g === 50 ? '4 4' : undefined} strokeWidth="1" />
            <text x={L - 6} y={y(g) + 3} textAnchor="end" className="fill-muted-foreground text-[10px]">{g}%</text>
          </g>
        ))}
        {trend.map((r, i) => (i % Math.ceil(trend.length / 6) === 0 || i === trend.length - 1) && (
          <text key={r.date} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[10px]">{niceDate(r.date, { day: '2-digit', month: 'short' })}</text>
        ))}
        {LINES.filter((l) => !hidden[l.key]).map((l) => {
          const pts = trend.map((r, i) => [x(i), r[l.key]?.fut_long_pct]).filter((p) => p[1] != null)
          return (
            <g key={l.key}>
              <path d={pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${y(p[1]).toFixed(1)}`).join(' ')} fill="none" className={l.stroke} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
              {pts.length > 0 && <circle cx={pts[pts.length - 1][0]} cy={y(pts[pts.length - 1][1])} r="3.5" className={cn(l.stroke, 'fill-card')} strokeWidth="2" />}
            </g>
          )
        })}
      </svg>
      <p className="mt-1 text-[11px] text-muted-foreground">Above the dashed 50% line = that group holds more index-futures buys than sells. Many traders watch for FII’s share turning up from very low levels (below about 30%) as an early sign that selling is drying up.</p>
    </Card>
  )
}

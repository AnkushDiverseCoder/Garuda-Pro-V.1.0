import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui'

/* Small building blocks the FII / DII and Result Calendar widgets share. */

const MOOD = {
  Bullish: { variant: 'success', icon: '▲' },
  Bearish: { variant: 'danger', icon: '▼' },
  Hedged: { variant: 'warning', icon: '◆' },
  Neutral: { variant: 'muted', icon: '●' },
}

/* "▲ STRONG BULLISH" */
export function MoodChip({ mood, strength, className }) {
  const m = MOOD[mood] || MOOD.Neutral
  return (
    <Badge variant={m.variant} shape="tag" className={cn('font-extrabold', className)}>
      <span aria-hidden>{m.icon}</span>{strength ? `${strength} ` : ''}{mood}
    </Badge>
  )
}

/* Indian grouping: 1,23,456 */
export const fmtIn = (n, d = 0) => (n == null || Number.isNaN(n) ? '—'
  : Number(n).toLocaleString('en-IN', { maximumFractionDigits: d, minimumFractionDigits: d }))

/* "+12,345" / "−8,210", coloured by direction (market up / down).
   `effect` (optional) colours by what it means for the market instead of by
   sign — e.g. more puts bought is a + number but bearish. effect=0 → plain. */
export function SignedNum({ v, unit = '', d = 0, effect, className }) {
  if (v == null) return <span className={cn('text-muted-foreground', className)}>—</span>
  const e = effect === undefined ? v : effect
  const tone = e > 0 ? 'text-success' : e < 0 ? 'text-danger' : 'text-foreground'
  return <span className={cn('tabular-nums', tone, className)}>{v > 0 ? '+' : v < 0 ? '−' : ''}{fmtIn(Math.abs(v), d)}{unit}</span>
}

/* A 0–100 meter with the 50 mark: where a group sits between selling and buying. */
export function BuyMeter({ value, label, className, dark }) {
  const v = value == null ? null : Math.max(0, Math.min(100, value))
  return (
    <div className={className}>
      <div className={cn('flex justify-between text-[11px]', dark ? 'text-white/60' : 'text-muted-foreground')}>
        <span>{label}</span><b className={cn(dark ? 'text-white' : 'text-foreground')}>{v == null ? '—' : `${v.toFixed(0)}%`}</b>
      </div>
      <div className={cn('relative mt-1 h-2 overflow-hidden rounded-full', dark ? 'bg-white/10' : 'bg-muted')}>
        {v != null && <div className={cn('absolute inset-y-0 left-0 rounded-full', v >= 55 ? 'bg-success' : v <= 45 ? 'bg-danger' : 'bg-primary')} style={{ width: `${v}%` }} />}
        <span aria-hidden className={cn('absolute inset-y-0 left-1/2 w-px', dark ? 'bg-white/50' : 'bg-foreground/40')} />
      </div>
      <div className={cn('mt-0.5 flex justify-between text-[10px]', dark ? 'text-white/40' : 'text-muted-foreground/80')}><span>sell side</span><span>buy side</span></div>
    </div>
  )
}

/* "Fri, 11 Dec" from an ISO date */
export const niceDate = (iso, opts = { weekday: 'short', day: '2-digit', month: 'short' }) => {
  if (!iso) return ''
  const d = new Date(`${iso}T00:00:00`)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-IN', opts)
}

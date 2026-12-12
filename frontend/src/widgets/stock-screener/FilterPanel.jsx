import { useMemo, useState } from 'react'
import { ChevronDown, Plus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, Checkbox, Input, RangeSlider, SearchInput } from '@/components/ui'
import { round, short, stepFor } from './format'

/* Left panel: every filter in use, each opening to its range or tick boxes.
   sc = useScreener(). onAdd opens the Add Filter box. */
export function FilterPanel({ sc, onAdd, className }) {
  const [open, setOpen] = useState(() => new Set())
  const toggle = (k) => setOpen((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n })
  const { filters } = sc.screen
  const active = filters.filter((f) => (f.values ? f.values.length : f.min !== '' || f.max !== '')).length

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
        <p className="text-sm font-semibold">{active ? `${active} filter${active > 1 ? 's' : ''} applied` : 'No filters applied'}</p>
        <Button size="sm" variant="outline" disabled={!filters.length} onClick={sc.resetFilters}>Reset all</Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {!filters.length && (
          <p className="px-4 py-6 text-sm text-muted-foreground">Add a filter to start narrowing down all NSE stocks — for example Stock Universe, RSI or 1M Return.</p>
        )}
        {filters.map((f) => {
          const field = sc.fields[f.key]
          if (!field) return null
          const isOpen = open.has(f.key)
          return (
            <div key={f.key} className="border-b border-border">
              <div className="flex items-center gap-1 pr-2">
                <button type="button" onClick={() => toggle(f.key)} aria-expanded={isOpen}
                  className="flex min-w-0 flex-1 items-center gap-2 px-4 py-3 text-left hover:bg-muted/50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{field.label}</span>
                    <Summary f={f} field={field} />
                  </span>
                  <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', isOpen && 'rotate-180')} />
                </button>
                <button type="button" onClick={() => sc.removeFilter(f.key)} aria-label={`Remove ${field.label}`}
                  className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-3.5" /></button>
              </div>
              {isOpen && (
                <div className="space-y-3 px-4 pb-4">
                  {field.desc && <p className="text-xs text-muted-foreground">{field.desc}</p>}
                  {field.kind === 'select'
                    ? <Ticks f={f} options={sc.meta.options?.[f.key] || []} onChange={(values) => sc.setFilter(f.key, { values })} />
                    : <Range f={f} field={field} stats={sc.meta.stats?.[f.key]} onChange={(p) => sc.setFilter(f.key, p)} />}
                </div>
              )}
            </div>
          )
        })}
      </div>
      <div className="border-t border-border p-3">
        <Button variant="ink" className="w-full" onClick={onAdd}><Plus />Add Filter</Button>
      </div>
    </div>
  )
}

function Summary({ f, field }) {
  let text = 'Any'
  if (f.values) text = f.values.length ? f.values.join(', ') : 'Any'
  else if (!Number.isFinite(parseFloat(f.min)) && !Number.isFinite(parseFloat(f.max))) text = 'Any'
  else if (f.min !== '' && f.max !== '') text = `${short(+f.min, field)} to ${short(+f.max, field)}`
  else if (f.min !== '') text = `At least ${short(+f.min, field)}`
  else if (f.max !== '') text = `At most ${short(+f.max, field)}`
  return <span className={cn('block truncate text-xs', text === 'Any' ? 'text-muted-foreground' : 'font-semibold text-foreground/80')}>{text}</span>
}

/* min / max boxes + a two-knob slider over the middle 98% of stocks, with a
   small bar chart of how the stocks are spread. A knob at the end = no limit. */
function Range({ f, field, stats, onChange }) {
  const lo = stats?.p1 ?? 0
  const hi = stats?.p99 ?? 100
  const step = stepFor(lo, hi)
  const clamp = (v, d) => (Number.isFinite(parseFloat(v)) ? Math.max(lo, Math.min(hi, parseFloat(v))) : d)
  const a = clamp(f.min, lo)
  const b = clamp(f.max, hi)
  const hist = stats?.hist || []
  const top = Math.max(1, ...hist)
  return (
    <div className="space-y-2">
      {hist.length > 0 && (
        <div className="flex h-10 items-end gap-px" aria-hidden>
          {hist.map((n, i) => {
            const x = lo + ((i + 0.5) / hist.length) * (hi - lo)
            return <span key={i} className={cn('flex-1 rounded-t-sm', x >= a && x <= b ? 'bg-ink/70' : 'bg-muted')} style={{ height: `${Math.max(4, (n / top) * 100)}%` }} />
          })}
        </div>
      )}
      {stats?.p1 != null && (
        <RangeSlider min={lo} max={hi} step={step} value={[a, b]} minStepsBetweenThumbs={0}
          onValueChange={([x, y]) => onChange({ min: x <= lo ? '' : String(round(x, step)), max: y >= hi ? '' : String(round(y, step)) })} />
      )}
      <div className="grid grid-cols-2 gap-2">
        <Box label="Min" value={f.min} placeholder={stats ? short(stats.min, field) : 'Any'} onChange={(min) => onChange({ min })} />
        <Box label="Max" value={f.max} placeholder={stats ? short(stats.max, field) : 'Any'} onChange={(max) => onChange({ max })} />
      </div>
      {field.unit && <p className="text-[11px] text-muted-foreground">In {field.unit}{stats?.median != null && ` · middle stock: ${short(stats.median, field)}`}</p>}
    </div>
  )
}

function Box({ label, value, placeholder, onChange }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold text-muted-foreground">{label}</span>
      <Input inputMode="decimal" value={value} placeholder={placeholder} className="h-9 px-3 text-xs"
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.\-]/g, ''))} />
    </label>
  )
}

function Ticks({ f, options, onChange }) {
  const [q, setQ] = useState('')
  const list = useMemo(() => options.filter((o) => String(o.value).toLowerCase().includes(q.toLowerCase())), [options, q])
  const flip = (v) => onChange(f.values.includes(v) ? f.values.filter((x) => x !== v) : [...f.values, v])
  return (
    <div className="space-y-2">
      {options.length > 8 && <SearchInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="h-9 text-xs" />}
      <div className="max-h-60 space-y-0.5 overflow-y-auto">
        {list.map((o) => (
          <label key={o.value} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-sm hover:bg-muted/60">
            <Checkbox checked={f.values.includes(o.value)} onCheckedChange={() => flip(o.value)} />
            <span className="min-w-0 flex-1 truncate">{o.value}</span>
            <span className="text-xs tabular-nums text-muted-foreground">{o.count}</span>
          </label>
        ))}
        {!list.length && <p className="px-1.5 py-2 text-xs text-muted-foreground">Nothing matches.</p>}
      </div>
      {f.values.length > 0 && <button type="button" className="text-xs font-semibold underline underline-offset-2" onClick={() => onChange([])}>Clear ticks</button>}
    </div>
  )
}

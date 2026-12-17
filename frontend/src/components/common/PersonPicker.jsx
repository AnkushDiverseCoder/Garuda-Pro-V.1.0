import { cn } from '@/lib/utils'
import { Select } from '@/components/ui'

/* Pick whose scans to see: "Me", each team member, or the whole team.
   `people` = [{ id, name, today, me }] (today = scans run today).
   `value` '' = me, 'all' = whole team, else a member id.
   `showToday` adds clickable chips for every teammate who scanned today. */
export function PersonPicker({ people = [], value = '', onChange, showToday = false, teamLabel = 'Whole team', className }) {
  const others = people.filter((p) => !p.me)
  const scanned = others.filter((p) => p.today > 0)
  const mine = people.find((p) => p.me)
  const tag = (p) => (p.today ? ` · ${p.today} today` : '')
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <Select value={value} onChange={(e) => onChange?.(e.target.value)} aria-label="Whose scans" className="min-w-40">
        <option value="">Me{mine ? tag(mine) : ''}</option>
        {others.map((p) => <option key={p.id} value={p.id}>{p.name}{tag(p)}</option>)}
        <option value="all">{teamLabel}</option>
      </Select>
      {showToday && scanned.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-muted-foreground">Scanned today:</span>
          {scanned.map((p) => (
            <button key={p.id} type="button" onClick={() => onChange?.(value === p.id ? '' : p.id)}
              className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-colors',
                value === p.id ? 'border-primary bg-hero text-primary' : 'border-border bg-muted/60 hover:bg-muted')}>
              <span className="size-1.5 rounded-full bg-primary" />
              {p.name} · {p.today}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

import { CalendarClock, Clock3, Landmark, MoonStar, Sunrise } from 'lucide-react'
import { cn } from '@/lib/utils'

function Tile({ icon, label, value, note, tone, onClick }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag type={onClick ? 'button' : undefined} onClick={onClick}
      className={cn('min-w-0 rounded-2xl px-4 py-3 text-left', tone, onClick && 'transition hover:ring-2 hover:ring-ink/15')}>
      <p className="flex items-center gap-1.5 truncate text-[11px] font-semibold uppercase tracking-wide text-foreground/70 [&_svg]:size-3.5">{icon}{label}</p>
      <p className="mt-0.5 truncate text-xl font-bold tabular-nums">{value}</p>
      {note && <p className="truncate text-xs text-foreground/70">{note}</p>}
    </Tag>
  )
}

const KIND = {
  panchak: ['Panchak', 'bg-coral-soft'],
  amavasya: ['Amavasya', 'bg-sand-soft'],
  trayodashi: ['Trayodashi', 'bg-primary-soft'],
}

/* Light summary tiles for the Panchang page (owner, 12 Dec 2026: "light
   colour shades as for Scan History"). day = /today, market = {open, why}
   for that day, spots = {panchak, amavasya, trayodashi} spotlight data,
   onOpen(kind) jumps to that list. */
export function PanchangTiles({ day, market, spots = {}, onOpen, className }) {
  if (!day) return null
  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6', className)}>
      <Tile icon={<Clock3 />} label="Rahu Kaal" value={day.rahu_kaal || '—'} note="avoid starting new work" tone="bg-coral-soft/70" />
      <Tile icon={<Sunrise />} label="Sun" value={`${day.sunrise} – ${day.sunset}`} note={day.place} tone="bg-warning-soft" />
      <Tile icon={<Landmark />} label="Market" value={market ? (market.open ? 'Open' : 'Shut') : '—'}
        note={market ? (market.open ? '9:15 – 3:30' : market.why || '') : ''} tone={market?.open ? 'bg-primary-soft/70' : 'bg-muted'} />
      {Object.entries(KIND).map(([k, [name, tone]]) => {
        const s = spots[k]
        const c = s?.current, n = s?.next
        return (
          <Tile key={k} icon={k === 'panchak' ? <CalendarClock /> : <MoonStar />} label={c ? `${name} · running` : `Next ${name}`}
            value={c ? `${c.remaining} left` : n ? `in ${n.starts_in}` : '…'} note={(c || n)?.starts} tone={cn(tone, c && 'ring-2 ring-coral')}
            onClick={onOpen ? () => onOpen(k) : undefined} />
        )
      })}
    </div>
  )
}

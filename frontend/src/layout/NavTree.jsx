import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'

/* The pages of one menu section (groups → links), Be.run style.
   Used by the desktop sub-menu panel AND the phone menu sheet. */
export function NavTree({ items, onNavigate, className }) {
  return (
    <ul className={cn('space-y-1', className)}>
      {items.map((it, i) => (it.children ? (
        <li key={it.label} className="pt-2 first:pt-0">
          <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{it.label}</p>
          <NavTree items={it.children} onNavigate={onNavigate} />
        </li>
      ) : (
        <li key={it.to} className={cn(items[i - 1]?.children && 'mt-2 border-t border-border pt-2')}>
          <NavLink to={it.to} onClick={onNavigate}
            className={({ isActive }) => cn('flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition-colors',
              isActive ? 'bg-hero text-primary' : 'hover:bg-muted')}>
            {it.label}
          </NavLink>
        </li>
      )))}
    </ul>
  )
}

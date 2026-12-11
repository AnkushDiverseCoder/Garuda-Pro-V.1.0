import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { NAV } from '@/nav.js'

/* Phone / tablet bottom tab bar: active tab = yellow pill. */
export function BottomTabBar({ items = NAV.filter((n) => n.to !== '/app/settings') }) {
  return (
    <nav aria-label="Main" className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-full bg-hero p-1.5 shadow-lift lg:hidden">
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} aria-label={label}
          className={({ isActive }) => cn('flex h-11 flex-1 items-center justify-center rounded-full transition-colors [&_svg]:size-5',
            isActive ? 'bg-primary text-primary-foreground' : 'text-white/70 hover:text-white')}>
          <Icon />
        </NavLink>
      ))}
    </nav>
  )
}

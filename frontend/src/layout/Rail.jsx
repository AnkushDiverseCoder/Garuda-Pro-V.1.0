import { Link, NavLink, useMatch, useNavigate } from 'react-router-dom'
import { Bell, LogOut, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/auth/AuthContext.jsx'
import { NAV } from '@/nav.js'
import { ThemeToggle, Tooltip } from '@/components/ui'
import { Logo } from './Logo'
import { AccountMenu } from './AccountMenu'

/* Round rail icon: active = charcoal circle with a yellow icon.
   Active is computed with useMatch — a NavLink className *function* inside a
   Radix asChild (Tooltip) gets stringified and every link looks active. */
export function RailLink({ to, label, icon: Icon }) {
  const active = !!useMatch({ path: to, end: false })
  return (
    <Tooltip content={label} side="right">
      <Link to={to} aria-label={label} aria-current={active ? 'page' : undefined}
        className={cn('flex size-11 items-center justify-center rounded-full transition-all [&_svg]:size-5',
          active ? 'bg-hero text-primary shadow-lift' : 'text-foreground/70 hover:bg-muted hover:text-foreground')}>
        <Icon />
      </Link>
    </Tooltip>
  )
}

export function RailButton({ label, icon: Icon, onClick, dot = false }) {
  return (
    <Tooltip content={label} side="right">
      <button onClick={onClick} aria-label={label} className="relative flex size-11 items-center justify-center rounded-full text-foreground/70 hover:bg-muted hover:text-foreground">
        <Icon className="size-5" />
        {dot && <span className="absolute right-3 top-2.5 size-2 rounded-full bg-coral ring-2 ring-card" />}
      </button>
    </Tooltip>
  )
}

export const RailGroup = ({ children, className }) => (
  <div className={cn('flex flex-col items-center gap-2 rounded-full bg-card p-1.5 shadow-soft', className)}>{children}</div>
)

/* Desktop left rail: logo, main nav, utilities, account. */
export function Rail({ items = NAV.filter((n) => n.to !== '/app/settings'), className }) {
  const { logout } = useAuth()
  const nav = useNavigate()
  return (
    <aside className={cn('sticky top-3 hidden h-[calc(100dvh-1.5rem)] w-24 shrink-0 flex-col items-center gap-6 py-7 lg:flex 2xl:top-4 2xl:h-[calc(100dvh-2rem)] 2xl:w-28', className)}>
      <NavLink to="/app/dashboard" aria-label="Garuda Pro home"><Logo /></NavLink>
      <RailGroup className="mt-4">{items.map((n) => <RailLink key={n.to} {...n} />)}</RailGroup>
      <RailGroup>
        <RailButton label="Notifications" icon={Bell} dot />
        <RailLink to="/app/settings" label="Settings" icon={Settings} />
      </RailGroup>
      <RailGroup className="mt-auto">
        <ThemeToggle />
        <RailButton label="Sign out" icon={LogOut} onClick={() => { logout(); nav('/') }} />
        <AccountMenu avatarClassName="size-11" />
      </RailGroup>
    </aside>
  )
}

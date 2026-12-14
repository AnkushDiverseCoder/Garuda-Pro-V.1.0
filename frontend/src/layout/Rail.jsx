import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/auth/AuthContext.jsx'
import { contains } from '@/nav.js'
import { useNav } from '@/hooks/useBroker'
import { Popover, PopoverContent, PopoverTrigger, ThemeToggle, Tooltip } from '@/components/ui'
import { Logo } from './Logo'
import { AccountMenu } from './AccountMenu'
import { NotificationBell, QuickCalc } from '@/components/common'
import { NavTree } from './NavTree'

const railIcon = (active) => cn('flex size-10 shrink-0 items-center justify-center rounded-full transition-all [&_svg]:size-[18px]',
  active ? 'bg-hero text-primary shadow-lift' : 'text-foreground/70 hover:bg-muted hover:text-foreground')

/* Round rail icon for a single page. Active state is computed from the
   location — a NavLink className *function* inside a Radix asChild (Tooltip)
   gets stringified and every link looks active. */
export function RailLink({ to, label, icon: Icon }) {
  const { pathname } = useLocation()
  const active = pathname === to || pathname.startsWith(to + '/')
  return (
    <Tooltip content={label} side="right">
      <Link to={to} aria-label={label} aria-current={active ? 'page' : undefined} className={railIcon(active)}><Icon /></Link>
    </Tooltip>
  )
}

/* Rail icon for a whole section: opens the sub-menu panel beside the rail. */
export function RailSection({ item }) {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const active = contains(item, pathname)
  const Icon = item.icon
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip content={item.label} side="right">
        <PopoverTrigger aria-label={`${item.label} menu`} aria-current={active ? 'page' : undefined} className={railIcon(active || open)}>
          <Icon />
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent side="right" align="start" sideOffset={14}
        className="max-h-[min(80dvh,640px)] w-72 overflow-y-auto rounded-3xl p-3 scrollbar-none">
        <p className="flex items-center gap-2 px-3 pb-2 pt-1 text-base font-semibold">
          <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground [&_svg]:size-3.5"><Icon /></span>
          {item.label}
        </p>
        <NavTree items={item.children} onNavigate={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  )
}

export function RailButton({ label, icon: Icon, onClick, dot = false }) {
  return (
    <Tooltip content={label} side="right">
      <button onClick={onClick} aria-label={label} className="relative flex size-10 items-center justify-center rounded-full text-foreground/70 hover:bg-muted hover:text-foreground">
        <Icon className="size-[18px]" />
        {dot && <span className="absolute right-2.5 top-2 size-2 rounded-full bg-coral ring-2 ring-card" />}
      </button>
    </Tooltip>
  )
}

export const RailGroup = ({ children, className }) => (
  <div className={cn('flex flex-col items-center gap-1 rounded-full bg-card p-1.5 shadow-soft', className)}>{children}</div>
)

/* Desktop left rail: logo, every menu section (scrolls if the screen is short),
   utilities, account. Built entirely from nav.js. */
export function Rail({ items: given, className }) {
  const menu = useNav()
  const items = given || menu.filter((n) => n.to !== '/app/settings')
  const { logout } = useAuth()
  const nav = useNavigate()
  return (
    <aside className={cn('sticky top-3 hidden h-[calc(100dvh-1.5rem)] w-24 shrink-0 flex-col items-center gap-4 py-6 lg:flex 2xl:top-4 2xl:h-[calc(100dvh-2rem)] 2xl:w-28', className)}>
      <NavLink to="/app/dashboard" aria-label="Garuda Pro home" className="shrink-0"><Logo /></NavLink>
      <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col items-center">
        <RailGroup className="min-h-0 overflow-y-auto overscroll-contain rounded-[28px] py-3 scrollbar-none [mask-image:linear-gradient(to_bottom,transparent,black_14px,black_calc(100%-14px),transparent)]">
          {items.map((n) => (n.children ? <RailSection key={n.label} item={n} /> : <RailLink key={n.to} {...n} />))}
        </RailGroup>
      </nav>
      <RailGroup className="shrink-0">
        <NotificationBell side="right" align="end" />
        <RailLink to="/app/settings" label="Settings" icon={Settings} />
        <QuickCalc side="right" align="end" />
        <ThemeToggle />
        <RailButton label="Sign out" icon={LogOut} onClick={() => { logout(); nav('/') }} />
        <AccountMenu avatarClassName="size-10" />
      </RailGroup>
    </aside>
  )
}

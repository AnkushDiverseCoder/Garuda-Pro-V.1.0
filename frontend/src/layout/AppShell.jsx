import { useState } from 'react'
import { Link, NavLink, Outlet, useMatch, useNavigate } from 'react-router-dom'
import { Bell, LogOut, Palette, Settings, User, Wallet } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext.jsx'
import { NAV } from '@/nav.js'
import { cn } from '@/lib/utils'
import { DESKS } from '@/data/dummy.js'
import {
  Avatar, Badge, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger, ProjectSwitcher, SearchInput, ThemeToggle, Tooltip,
} from '@/components/ui'

export function Logo({ withText = true, className }) {
  return (
    <span className={cn('flex flex-col items-center gap-1', className)}>
      <span className="flex size-10 items-center justify-center rounded-full bg-hero">
        <img src="/namam.svg" alt="Garuda Pro" className="size-6" />
      </span>
      {withText && <span className="text-[11px] font-extrabold tracking-tight">Garuda<span className="text-coral">.pro</span></span>}
    </span>
  )
}

/* round rail icon: active = black circle, yellow icon.
   (active is computed here, not via NavLink's className function — the Tooltip's
   Slot would stringify that function and every link would look "active") */
function RailLink({ to, label, icon: Icon }) {
  const active = !!useMatch({ path: to, end: false })
  return (
    <Tooltip content={label} side="right">
      <Link
        to={to}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex size-11 items-center justify-center rounded-full transition-all [&_svg]:size-5',
          active ? 'bg-hero text-primary shadow-lift' : 'text-foreground/70 hover:bg-muted hover:text-foreground',
        )}
      >
        <Icon />
      </Link>
    </Tooltip>
  )
}

const RailGroup = ({ children, className }) => (
  <div className={cn('flex flex-col items-center gap-2 rounded-full bg-card p-1.5 shadow-soft', className)}>{children}</div>
)

function AccountMenu({ user, onLogout, side = 'right', children }) {
  const nav = useNavigate()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent side={side} align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5 text-foreground">
          <span className="text-sm font-bold">{user?.name}</span>
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            {user?.id} <Badge variant={user?.role === 'admin' ? 'yellow' : 'sand'} className="px-1.5 text-[9px] uppercase">{user?.role}</Badge>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => nav('/app/settings')}><User />My profile</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nav('/app/settings')}><Settings />Settings</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nav('/app/ui')}><Palette />UI kit</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={onLogout}><LogOut />Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default function AppShell() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  const [desk, setDesk] = useState(user?.role === 'admin' ? 'admin' : 'me')
  const desks = user?.role === 'admin' ? DESKS : DESKS.filter((d) => d.id === 'me')
  const main = NAV.filter((n) => n.to !== '/app/settings')
  const doLogout = () => { logout(); nav('/') }
  const first = (user?.name || 'there').split(' ')[0]

  return (
    <div className="min-h-dvh lg:p-5">
      {/* the rounded app frame (desktop) */}
      <div className="mx-auto flex min-h-dvh max-w-[1440px] bg-background lg:min-h-[calc(100dvh-2.5rem)] lg:rounded-3xl lg:shadow-lift">
        {/* ---------- left rail (desktop) ---------- */}
        <aside className="sticky top-5 hidden h-[calc(100dvh-2.5rem)] w-24 shrink-0 flex-col items-center gap-6 py-7 lg:flex">
          <NavLink to="/app/dashboard" aria-label="Garuda Pro home"><Logo /></NavLink>
          <RailGroup className="mt-4">{main.map((n) => <RailLink key={n.to} {...n} />)}</RailGroup>
          <RailGroup>
            <Tooltip content="Notifications" side="right">
              <button className="relative flex size-11 items-center justify-center rounded-full text-foreground/70 hover:bg-muted hover:text-foreground" aria-label="Notifications">
                <Bell className="size-5" /><span className="absolute right-3 top-2.5 size-2 rounded-full bg-coral ring-2 ring-card" />
              </button>
            </Tooltip>
            <RailLink to="/app/settings" label="Settings" icon={Settings} />
          </RailGroup>
          <RailGroup className="mt-auto">
            <ThemeToggle />
            <Tooltip content="Sign out" side="right">
              <button onClick={doLogout} aria-label="Sign out" className="flex size-11 items-center justify-center rounded-full text-foreground/70 hover:bg-muted hover:text-foreground"><LogOut className="size-5" /></button>
            </Tooltip>
            <AccountMenu user={user} onLogout={doLogout}>
              <button aria-label="Account menu" className="rounded-full ring-2 ring-transparent transition hover:ring-primary"><Avatar name={user?.name || 'User'} className="size-11" /></button>
            </AccountMenu>
          </RailGroup>
        </aside>

        {/* ---------- content ---------- */}
        <div className="flex min-w-0 flex-1 flex-col px-4 pb-28 pt-4 sm:px-6 lg:py-7 lg:pl-2 lg:pr-8">
          {/* mobile top bar */}
          <div className="mb-4 flex items-center gap-2 lg:hidden">
            <NavLink to="/app/dashboard" aria-label="Garuda Pro home"><Logo withText={false} /></NavLink>
            <ProjectSwitcher label="Desks" items={desks} value={desk} onChange={setDesk} compact />
            <div className="ml-auto flex items-center gap-1.5">
              <ThemeToggle />
              <Button variant="ink" size="sm" className="h-9" onClick={() => nav('/app/settings')}><Wallet />Top-Up</Button>
              <AccountMenu user={user} onLogout={doLogout} side="bottom">
                <button aria-label="Account menu" className="rounded-full"><Avatar name={user?.name || 'User'} /></button>
              </AccountMenu>
            </div>
          </div>

          {/* greeting header */}
          <header className="mb-6 flex flex-wrap items-center gap-4">
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Hi, {first}!</h1>
              <p className="mt-1 text-sm text-muted-foreground">Let's take a look at the market today</p>
            </div>
            <div className="ml-auto hidden items-center gap-3 lg:flex">
              <ProjectSwitcher label="Desks" items={desks} value={desk} onChange={setDesk} />
              <SearchInput wrapperClassName="w-64" placeholder="Search stocks, scans…" aria-label="Search" />
              <Button variant="ink" size="lg" className="h-12 px-7" onClick={() => nav('/app/settings')}><Wallet />Top-Up</Button>
            </div>
            <SearchInput wrapperClassName="w-full lg:hidden" placeholder="Search stocks, scans…" aria-label="Search" />
          </header>

          <main className="animate-fade-in">
            <Outlet />
          </main>
        </div>
      </div>

      {/* ---------- bottom tab bar (phones / tablets) ---------- */}
      <nav aria-label="Main" className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-full bg-hero p-1.5 shadow-lift lg:hidden">
        {main.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} aria-label={label}
            className={({ isActive }) => cn('flex h-11 flex-1 items-center justify-center rounded-full transition-colors [&_svg]:size-5',
              isActive ? 'bg-primary text-primary-foreground' : 'text-white/70 hover:text-white')}>
            <Icon />
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

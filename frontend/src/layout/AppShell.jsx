import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, Headphones, LogOut, Menu, Palette, User, Wallet } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext.jsx'
import { NAV } from '@/nav.js'
import { cn } from '@/lib/utils'
import { DESKS } from '@/data/dummy.js'
import {
  Avatar, Badge, Button, Dialog, DialogContent, DialogTitle, DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, ProjectSwitcher, SearchInput, ThemeToggle, Tooltip,
} from '@/components/ui'

export function Logo({ withText = true, alwaysText = false, className }) {
  return (
    <span className={cn('flex items-center gap-2', className)}>
      <span className="flex size-9 items-center justify-center rounded-xl bg-hero ring-2 ring-primary/70">
        <img src="/namam.svg" alt="Garuda Pro" className="size-6" />
      </span>
      {withText && <span className={cn('text-sm font-extrabold tracking-tight', alwaysText ? 'inline' : 'hidden min-[1400px]:inline')}>Garuda <span className="text-primary">Pro</span></span>}
    </span>
  )
}

export default function AppShell() {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  const [desk, setDesk] = useState(user?.role === 'admin' ? 'admin' : 'me')
  const [menuOpen, setMenuOpen] = useState(false)
  const desks = user?.role === 'admin' ? DESKS : DESKS.filter((d) => d.id === 'me')

  return (
    <div className="mx-auto min-h-dvh max-w-[1440px] px-3 pb-10 pt-3 sm:px-5">
      {/* ---------- top bar ---------- */}
      <header className="sticky top-3 z-40 flex h-16 items-center gap-2 rounded-2xl border border-border/70 bg-card/90 px-3 shadow-soft backdrop-blur sm:gap-3 sm:px-4">
        <NavLink to="/app/dashboard" aria-label="Garuda Pro home"><Logo /></NavLink>
        <ProjectSwitcher label="Desks" items={desks} value={desk} onChange={setDesk} className="ml-1" />

        <nav className="ml-1 hidden h-full items-stretch gap-0.5 xl:flex" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => cn(
                'relative flex items-center gap-1.5 whitespace-nowrap px-2.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground [&_svg]:size-4',
                isActive && 'text-foreground after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-foreground',
              )}
            >
              <Icon />{label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <SearchInput wrapperClassName="hidden w-52 min-[1400px]:block" className="h-9" shortcut="/" aria-label="Search" />
          <Tooltip content="Help & support"><Button variant="ghost" size="icon" className="hidden sm:inline-flex" aria-label="Help"><Headphones /></Button></Tooltip>
          <Tooltip content="Notifications"><Button variant="ghost" size="icon" className="hidden sm:inline-flex" aria-label="Notifications"><Bell /></Button></Tooltip>
          <ThemeToggle />
          <Button variant="ink" size="sm" className="h-9 px-3.5" onClick={() => nav('/app/settings')}>
            <Wallet />Top-Up
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="group flex items-center gap-1 rounded-full p-0.5 hover:bg-muted" aria-label="Account menu">
                <Avatar name={user?.name || 'User'} />
                <ChevronDown className="hidden size-4 text-muted-foreground sm:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              <DropdownMenuLabel className="flex flex-col gap-0.5 text-foreground">
                <span className="text-sm font-bold">{user?.name}</span>
                <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  {user?.id} <Badge variant={user?.role === 'admin' ? 'orange' : 'violet'} className="px-1.5 text-[9px] uppercase">{user?.role}</Badge>
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => nav('/app/settings')}><User />My profile</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => nav('/app/ui')}><Palette />UI kit</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => { logout(); nav('/') }}><LogOut />Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="outline" size="icon" className="xl:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu /></Button>
        </div>
      </header>

      {/* ---------- mobile menu (sheet) ---------- */}
      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent side="right" aria-describedby={undefined}>
          <DialogTitle className="mb-4"><Logo alwaysText /></DialogTitle>
          <SearchInput aria-label="Search" />
          <nav className="mt-4 flex flex-col gap-1" aria-label="Main mobile">
            {NAV.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} onClick={() => setMenuOpen(false)}
                className={({ isActive }) => cn('flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold [&_svg]:size-4',
                  isActive ? 'bg-ink text-ink-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground')}>
                <Icon />{label}
              </NavLink>
            ))}
          </nav>
        </DialogContent>
      </Dialog>

      <main className="mt-5 animate-fade-in">
        <Outlet />
      </main>
    </div>
  )
}

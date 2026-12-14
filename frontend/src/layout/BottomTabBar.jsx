import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { LayoutDashboard, Menu, Radar, LineChart, NotebookPen } from 'lucide-react'
import { cn } from '@/lib/utils'
import { NAV, contains } from '@/nav.js'
import { useNav } from '@/hooks/useBroker'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui'
import { NavTree } from './NavTree'

/* The whole menu on a phone: every section with its pages. */
export function MenuSheet({ open, onOpenChange }) {
  const { pathname } = useLocation()
  const close = () => onOpenChange(false)
  const nav = useNav()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent side="right" className="w-full max-w-md rounded-l-3xl p-5">
        <DialogHeader><DialogTitle>Menu</DialogTitle><DialogDescription>Every Garuda page</DialogDescription></DialogHeader>
        <div className="space-y-2">
          {nav.map((s) => (s.children ? (
            <details key={s.label} open={contains(s, pathname)} className="group rounded-2xl bg-muted p-2">
              <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-full px-2 py-1.5 text-sm font-semibold">
                <span className="flex size-8 items-center justify-center rounded-full bg-card [&_svg]:size-4"><s.icon /></span>{s.label}
              </summary>
              <NavTree items={s.children} onNavigate={close} className="mt-2" />
            </details>
          ) : (
            <NavLink key={s.to} to={s.to} onClick={close}
              className={({ isActive }) => cn('flex items-center gap-2.5 rounded-2xl p-2 text-sm font-semibold', isActive ? 'bg-hero text-primary' : 'bg-muted')}>
              <span className="flex size-8 items-center justify-center rounded-full bg-card text-foreground [&_svg]:size-4"><s.icon /></span>{s.label}
            </NavLink>
          )))}
        </div>
      </DialogContent>
    </Dialog>
  )
}

const TABS = [
  { to: '/app/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/app/scanner', label: 'Scanner', icon: Radar, section: 'Scanner' },
  { to: '/app/analysis', label: 'Analysis', icon: LineChart, section: 'Analysis' },
  { to: '/app/journal', label: 'Trade Journal', icon: NotebookPen },
]

/* Phone / tablet bottom tab bar: 4 favourites + Menu (the whole tree). */
export function BottomTabBar({ tabs = TABS }) {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const cls = (on) => cn('flex h-11 flex-1 items-center justify-center rounded-full transition-colors [&_svg]:size-5',
    on ? 'bg-primary text-primary-foreground' : 'text-white/70 hover:text-white')
  return (
    <>
      <nav aria-label="Quick" className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-full bg-hero p-1.5 shadow-lift lg:hidden">
        {tabs.map(({ to, label, icon: Icon, section }) => {
          const sec = section && NAV.find((n) => n.label === section)
          return sec
            ? <button key={to} aria-label={`${label} menu`} className={cls(contains(sec, pathname))} onClick={() => setOpen(true)}><Icon /></button>
            : <NavLink key={to} to={to} aria-label={label} className={({ isActive }) => cls(isActive)}><Icon /></NavLink>
        })}
        <button aria-label="Open menu" className={cls(open)} onClick={() => setOpen(true)}><Menu /></button>
      </nav>
      <MenuSheet open={open} onOpenChange={setOpen} />
    </>
  )
}

import { NavLink, useNavigate } from 'react-router-dom'
import { Wallet } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext.jsx'
import { Button, SearchInput, ThemeToggle } from '@/components/ui'
import { NotificationBell, QuickCalc } from '@/components/common'
import { Logo } from './Logo'
import { AccountMenu } from './AccountMenu'

/* Phone / tablet top bar (hidden on desktop, where the Rail takes over). */
export function MobileTopBar() {
  const nav = useNavigate()
  return (
    <div className="mb-4 flex items-center gap-2 lg:hidden">
      <NavLink to="/app/dashboard" aria-label="Garuda Pro home"><Logo withText={false} /></NavLink>
      <div className="ml-auto flex items-center gap-1.5">
        <NotificationBell side="bottom" align="end" />
        <QuickCalc />
        <ThemeToggle />
        <Button variant="ink" size="sm" className="h-9" onClick={() => nav('/app/settings?tab=ai')}><Wallet />Top-Up</Button>
        <AccountMenu side="bottom" />
      </div>
    </div>
  )
}

/* "Hi, Name!" greeting, search and Top-Up (desktop). */
export function GreetingHeader({ subtitle = "Let's take a look at the market today" }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const first = (user?.name || 'there').split(' ')[0]
  return (
    <header className="mb-6 flex flex-wrap items-center gap-4 2xl:mb-8">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px] 2xl:text-[32px]">Hi, {first}!</h1>
        <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      <div className="ml-auto hidden items-center gap-3 lg:flex">
        <SearchInput wrapperClassName="w-64 2xl:w-96" placeholder="Search stocks, scans…" aria-label="Search" />
        <Button variant="ink" size="lg" className="h-12 px-7" onClick={() => nav('/app/settings?tab=ai')}><Wallet />Top-Up</Button>
      </div>
      <SearchInput wrapperClassName="w-full lg:hidden" placeholder="Search stocks, scans…" aria-label="Search" />
    </header>
  )
}

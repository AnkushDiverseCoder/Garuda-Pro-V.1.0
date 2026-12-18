import { useSearchParams } from 'react-router-dom'
import { Archive, BellRing, Bot, ListChecks, Plug, UserRound, Users } from 'lucide-react'
import * as T from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'
import { useAuth } from '@/auth/AuthContext.jsx'
import { useBroker } from '@/hooks/useBroker'
import { AccountCard, AiBalanceCard, AiKeyCard, AlertSettings, BackupCard, BrokerChoice, DhanConnect, IntradayFiveSettings, MarketBells, PasswordCard, StorageCard, TeamTable, ZerodhaConnect } from '@/widgets'

/* Settings — layout only: its tabs, each one an independent widget (Admin: + Intraday 5 list).
   ?tab=zerodha|alerts|ai|account|team|backup opens a tab directly (Zerodha returns here).
   14 Dec 2026: a member picks their broker (Zerodha or Dhan) on the first tab. */
const TABS = [
  { id: 'zerodha', label: 'Zerodha', hint: 'Live data connection', icon: Plug },
  { id: 'alerts', label: 'Alerts & bells', hint: 'Phone alerts, market bells', icon: BellRing },
  { id: 'ai', label: 'AI', hint: 'Claude key & balance', icon: Bot },
  { id: 'account', label: 'My account', hint: 'Password', icon: UserRound },
  { id: 'team', label: 'Team', hint: 'Logins & online', icon: Users, admin: true },
  { id: 'intraday', label: 'Intraday 5', hint: 'Stocks & 5-year check', icon: ListChecks, admin: true },
  { id: 'backup', label: 'Backup', hint: 'Download all data', icon: Archive, admin: true },
]

export default function Settings() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const broker = useBroker()
  const tabs = TABS.filter((t) => !t.admin || user?.role === 'admin')
    .map((t) => (t.id === 'zerodha' && broker.canChoose ? { ...t, label: 'Broker', hint: 'Zerodha or Dhan' } : t))
  const tab = tabs.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'zerodha'
  const kiteNotice = params.get('kite')
  const dhanToken = params.get('dhan_token') || ''

  return (
    <T.Root value={tab} onValueChange={(v) => setParams({ tab: v }, { replace: true })} orientation="vertical"
      className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-5 2xl:grid-cols-[17rem_minmax(0,1fr)] 2xl:gap-6">
      <T.List aria-label="Settings sections"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:px-0 lg:sticky lg:top-6 lg:flex-col lg:self-start lg:rounded-3xl lg:bg-card lg:p-2 lg:shadow-soft">
        {tabs.map(({ id, label, hint, icon: Icon }) => (
          <T.Trigger key={id} value={id} aria-label={label}
            className={cn('group flex shrink-0 items-center gap-3 rounded-full border border-border bg-card py-1.5 pl-1.5 pr-4 text-left transition-colors lg:rounded-2xl lg:border-0 lg:p-2.5',
              'hover:bg-muted data-[state=active]:border-hero data-[state=active]:bg-hero data-[state=active]:text-white')}>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground group-data-[state=active]:bg-primary group-data-[state=active]:text-primary-foreground [&_svg]:size-4"><Icon /></span>
            <span className="min-w-0">
              <span className="block whitespace-nowrap text-sm font-semibold">{label}</span>
              <span className="hidden text-xs text-muted-foreground group-data-[state=active]:text-white/60 lg:block">{hint}</span>
            </span>
          </T.Trigger>
        ))}
      </T.List>

      <div className="min-w-0">
        <T.Content value="zerodha" className="animate-fade-in space-y-4 focus-visible:outline-none lg:space-y-5">
          <BrokerChoice />
          {broker.broker === 'dhan' || dhanToken
            ? <DhanConnect tokenFromUrl={dhanToken} onTokenUsed={() => setParams({ tab: 'zerodha' }, { replace: true })} />
            : <ZerodhaConnect notice={kiteNotice} />}
          {user?.role === 'admin' && <StorageCard />}
        </T.Content>
        <T.Content value="ai" className="animate-fade-in focus-visible:outline-none">
          <div className="grid gap-4 xl:grid-cols-2 xl:gap-5 2xl:gap-6"><AiKeyCard /><AiBalanceCard /></div>
        </T.Content>
        <T.Content value="account" className="animate-fade-in focus-visible:outline-none">
          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] xl:gap-5 2xl:gap-6"><AccountCard /><PasswordCard /></div>
        </T.Content>
        <T.Content value="alerts" className="animate-fade-in space-y-4 focus-visible:outline-none lg:space-y-5"><MarketBells /><AlertSettings /></T.Content>
        {user?.role === 'admin' && <T.Content value="backup" className="animate-fade-in focus-visible:outline-none"><BackupCard /></T.Content>}
        {user?.role === 'admin' && <T.Content value="intraday" className="animate-fade-in focus-visible:outline-none"><IntradayFiveSettings /></T.Content>}
        {user?.role === 'admin' && <T.Content value="team" className="animate-fade-in focus-visible:outline-none"><TeamTable /></T.Content>}
      </div>
    </T.Root>
  )
}

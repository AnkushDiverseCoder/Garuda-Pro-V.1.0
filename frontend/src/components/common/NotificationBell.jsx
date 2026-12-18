import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Bell, BellRing, Briefcase, Crosshair, Eye, Radar, TrendingUp, Trophy, TrendingDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { agoLabel } from '@/lib/time'
import { Popover, PopoverContent, PopoverTrigger, Tooltip } from '@/components/ui'
import { useNotifications } from '@/hooks/useNotifications'

/* Bell with the unread count; opens the list. Opening it marks all as read.
   `side` / `align` place the panel (right of the desktop rail, below on phones). */
const KIND = {
  scan: { icon: Radar, tone: 'bg-primary text-primary-foreground' },
  win: { icon: Trophy, tone: 'bg-success text-white' },
  loss: { icon: TrendingDown, tone: 'bg-danger text-white' },
  reminder: { icon: BellRing, tone: 'bg-hero text-primary' },
  alert: { icon: AlertTriangle, tone: 'bg-coral text-white' },
  bell: { icon: Bell, tone: 'bg-primary text-primary-foreground' },
  swing: { icon: TrendingUp, tone: 'bg-ink text-ink-foreground' },
  watch: { icon: Eye, tone: 'bg-coral text-white' },
  holding: { icon: Briefcase, tone: 'bg-sand-soft text-foreground' },
  setup: { icon: Crosshair, tone: 'bg-primary text-primary-foreground' },
}

export function NotificationBell({ side = 'right', align = 'end', className }) {
  const { items, unread, markSeen } = useNotifications()
  const [open, setOpen] = useState(false)
  const onOpen = (v) => {
    setOpen(v)
    if (!v && unread) markSeen()
  }
  return (
    <Popover open={open} onOpenChange={onOpen}>
      <Tooltip content="Notifications" side={side === 'right' ? 'right' : 'bottom'}>
        <PopoverTrigger aria-label={unread ? `Notifications, ${unread} new` : 'Notifications'}
          className={cn('relative flex size-10 items-center justify-center rounded-full text-foreground/70 hover:bg-muted hover:text-foreground', className)}>
          <Bell className="size-[18px]" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-coral px-1 text-[10px] font-bold leading-4 text-white ring-2 ring-card">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent side={side} align={align} sideOffset={14} className="w-[min(92vw,380px)] rounded-3xl p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="font-semibold">Notifications</p>
          <span className="text-xs text-muted-foreground">{unread ? `${unread} new` : 'All read'} · last 3 days</span>
        </div>
        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">Nothing yet. New scans, results and reminders show here.</p>
        ) : (
          <ul className="max-h-[min(70dvh,520px)] divide-y divide-border overflow-y-auto">
            {items.map((n) => {
              const k = KIND[n.kind] || KIND.scan
              const Icon = k.icon
              return (
                <li key={n.id}>
                  <Link to={n.link || '/app/dashboard'} onClick={() => onOpen(false)}
                    className={cn('flex gap-3 px-4 py-3 transition-colors hover:bg-muted', n.unread && 'bg-primary-soft/40')}>
                    <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full [&_svg]:size-4', k.tone)}><Icon /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold leading-snug">{n.title}</span>
                        {n.unread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-coral" aria-label="new" />}
                      </span>
                      {n.text && <span className="mt-0.5 block text-xs text-muted-foreground">{n.text}</span>}
                      <span className="mt-0.5 block text-[11px] text-muted-foreground">{agoLabel(n.ts)}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}

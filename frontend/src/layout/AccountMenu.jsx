import { useNavigate } from 'react-router-dom'
import { LogOut, Palette, Settings, User } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext.jsx'
import {
  Avatar, Badge, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui'

/* Avatar button + account dropdown. Reads the user itself — drop it anywhere. */
export function AccountMenu({ side = 'right', avatarClassName }) {
  const { user, logout } = useAuth()
  const nav = useNavigate()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button aria-label="Account menu" className="rounded-full ring-2 ring-transparent transition hover:ring-primary">
          <Avatar name={user?.name || 'User'} className={avatarClassName} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side={side} align="end" className="w-56">
        <DropdownMenuLabel className="flex flex-col gap-0.5 text-foreground">
          <span className="text-sm font-bold">{user?.name}</span>
          <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            {user?.id} <Badge variant={user?.role === 'admin' ? 'yellow' : 'sand'} className="px-1.5 text-[9px] uppercase">{user?.role}</Badge>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => nav('/app/settings?tab=account')}><User />My account</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nav('/app/settings')}><Settings />Settings</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => nav('/app/ui')}><Palette />UI kit</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem destructive onSelect={() => { logout(); nav('/') }}><LogOut />Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

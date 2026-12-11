import { ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Avatar, Badge, Card } from '@/components/ui'
import { useAuth } from '@/auth/AuthContext.jsx'

/* Who am I signed in as. */
export function AccountCard({ className }) {
  const { user } = useAuth()
  return (
    <Card tone="sand" className={cn('flex flex-col items-start gap-4 self-start p-6', className)}>
      <Avatar name={user?.name || 'User'} className="size-16 text-lg" />
      <div>
        <h3 className="text-2xl font-semibold tracking-tight">{user?.name}</h3>
        <p className="mt-1 text-sm text-foreground/70">Login ID: <b>{user?.id}</b></p>
      </div>
      <Badge variant="ink" className="uppercase"><ShieldCheck />{user?.role === 'admin' ? 'Admin' : 'Team member'}</Badge>
      <p className="text-xs text-foreground/60">Forgot your password? {user?.role === 'admin' ? 'Use “Forgot admin password?” on the sign-in page.' : 'Ask the Admin to reset it.'}</p>
    </Card>
  )
}

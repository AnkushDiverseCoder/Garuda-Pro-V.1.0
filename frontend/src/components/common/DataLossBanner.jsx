import { useNavigate } from 'react-router-dom'
import { HardDriveDownload } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'
import { useAuth } from '@/auth/AuthContext.jsx'
import { useStorageCheck } from '@/hooks/useAccount'

/* Admin only: the server's /data folder is NOT kept between redeploys, so
   passwords and saved keys reset on every deploy. Shown until it is fixed. */
export function DataLossBanner({ className }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const isAdmin = user?.role === 'admin'
  const { data } = useStorageCheck(isAdmin)
  if (!isAdmin || !data || data.kept !== false) return null
  return (
    <div role="alert" className={cn('mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-coral-soft px-4 py-3 lg:mb-5 sm:flex-nowrap', className)}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-coral text-white [&_svg]:size-4"><HardDriveDownload /></span>
      <p className="min-w-0 flex-1 basis-56 text-sm"><b>Saved data is wiped on every redeploy</b><span className="text-muted-foreground"> — passwords go back to the Dokploy value and saved keys vanish. Add a volume for /data in Dokploy (steps in Settings).</span></p>
      <Button size="sm" variant="ink" onClick={() => nav('/app/settings?tab=zerodha')}>See how to fix</Button>
    </div>
  )
}

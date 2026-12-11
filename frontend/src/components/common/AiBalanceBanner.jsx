import { useNavigate } from 'react-router-dom'
import { BatteryLow } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext.jsx'
import { Button } from '@/components/ui'
import { useAiWallet } from '@/hooks/useAi'

/* Admin only: yellow bar when the team's AI balance is below the warning
   level (₹300 by default). Shows only once the company Claude key is in use. */
export function AiBalanceBanner({ settingsPath = '/app/settings?tab=ai' }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const admin = user?.role === 'admin'
  const { data: w } = useAiWallet()
  if (!admin || !w || !w.has_company_key || !w.is_low) return null
  const inr = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground sm:flex-nowrap lg:mb-5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-hero text-primary"><BatteryLow className="size-4" /></span>
      <p className="min-w-0 flex-1 basis-56 text-sm">
        <b>AI balance is low — time to recharge.</b> {inr(w.balance_inr)} left (warning below {inr(w.low_alert_inr)}).
      </p>
      <Button size="sm" variant="ink" onClick={() => nav(settingsPath)}>Record a recharge</Button>
    </div>
  )
}

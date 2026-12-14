import { useNavigate } from 'react-router-dom'
import { BatteryLow } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext.jsx'
import { Button } from '@/components/ui'
import { useAiWallet } from '@/hooks/useAi'

/* Yellow bar when an AI balance is below its warning level.
   Admin: the company balance (only once the company key is in use).
   Member: their own wallet (only once they have one). */
export function AiBalanceBanner({ settingsPath = '/app/settings?tab=ai' }) {
  const { user } = useAuth()
  const nav = useNavigate()
  const admin = user?.role === 'admin'
  const { data: w } = useAiWallet()
  if (!w || !w.is_low) return null
  if (admin ? !w.has_company_key || w.personal : !w.personal) return null
  const inr = (n) => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground sm:flex-nowrap lg:mb-5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-hero text-primary"><BatteryLow className="size-4" /></span>
      <p className="min-w-0 flex-1 basis-56 text-sm">
        <b>{admin ? 'Company AI balance is low — time to recharge.' : w.mode === 'own' ? 'Your AI balance is low — time to recharge.' : 'Your AI limit is nearly used — ask the Admin for more.'}</b> {inr(w.balance_inr)} left (warning below {inr(w.low_alert_inr)}).
      </p>
      <Button size="sm" variant="ink" onClick={() => nav(settingsPath)}>{admin || w.mode === 'own' ? 'Record a recharge' : 'See my balance'}</Button>
    </div>
  )
}

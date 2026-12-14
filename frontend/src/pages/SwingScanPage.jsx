import { useAuth } from '@/auth/AuthContext.jsx'
import { SwingScan } from '@/widgets'

/* Swing Scan (owner, 14 Dec 2026) — layout only. */
export default function SwingScanPage() {
  const { user } = useAuth()
  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Swing Scan (Stocks)</h1>
        <p className="text-sm text-muted-foreground">Breakout and pullback F&O stocks for 2–15 day trades. Buy only above the "Buy above" price, keep the stop loss, aim for the target (2 × risk).</p>
      </div>
      <SwingScan canRun={user?.role === 'admin'} />
    </div>
  )
}

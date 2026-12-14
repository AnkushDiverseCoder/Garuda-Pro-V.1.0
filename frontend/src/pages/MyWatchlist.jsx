import { Watchlist } from '@/widgets'

/* My Watchlist (owner, 14 Dec 2026) — layout only. */
export default function MyWatchlist() {
  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My Watchlist</h1>
        <p className="text-sm text-muted-foreground">Add the stocks you are waiting for. Garuda checks them every 5 minutes in market hours and alerts your phone once your price comes.</p>
      </div>
      <Watchlist />
    </div>
  )
}

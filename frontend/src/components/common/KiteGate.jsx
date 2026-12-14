import { useNavigate } from 'react-router-dom'
import { Plug, RefreshCw } from 'lucide-react'
import { Button, Card, IconTile, Skeleton } from '@/components/ui'
import { useKiteStatus } from '@/hooks/useKite'

/* Wrap any page or widget that needs live Zerodha data:
     <KiteGate what="the Breakout scan"> …page… </KiteGate>
   Connected → shows the children. Not connected → one clear card instead of a
   broken page. `fallback` replaces the card if a page wants its own. */
export function KiteGate({ children, what = 'this page', fallback, settingsPath = '/app/settings' }) {
  const nav = useNavigate()
  const { connected, state, reload, team } = useKiteStatus()

  if (state === 'loading') return <Skeleton className="h-40 w-full rounded-3xl" />
  if (connected) return children
  if (fallback) return fallback

  const offline = state === 'offline'
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <IconTile tone="ink"><Plug /></IconTile>
      <h2 className="text-lg font-semibold">{offline ? 'The Garuda server is not reachable' : team ? 'Live data starts after the Admin’s Zerodha login' : 'Connect Zerodha Kite first'}</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        {offline
          ? 'Please check the server is running, then try again.'
          : team
            ? `${what[0].toUpperCase() + what.slice(1)} needs live market data. For Dhan members it comes from the team’s Zerodha, which the Admin connects each morning — please check again in a little while.`
            : `${what[0].toUpperCase() + what.slice(1)} needs live market data from your Zerodha Kite login. Connect it in Settings — it lasts for the whole trading day.`}
      </p>
      <div className="mt-1 flex flex-wrap justify-center gap-2">
        {!offline && !team && <Button variant="ink" onClick={() => nav(settingsPath)}><Plug />Open Settings</Button>}
        <Button variant="soft" onClick={() => reload()}><RefreshCw />Check again</Button>
      </div>
    </Card>
  )
}

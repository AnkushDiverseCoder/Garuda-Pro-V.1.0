import { cn } from '@/lib/utils'
import { Card, CardHeader, CardTitle, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui'
import { useMovers } from '@/hooks/useMarket'
import { MoverRow } from './MoverRow'

/* Gainers / Losers list with pill tabs. */
export function TopMovers({ title = 'Top Movers', limit = 5, universe, className }) {
  const { data: gainers, universe: liveUniverse } = useMovers('gainers', limit)
  const { data: losers } = useMovers('losers', limit)
  return (
    <Card className={className}>
      <Tabs defaultValue="gainers">
        <CardHeader className="flex-wrap items-center">
          <CardTitle>{title}</CardTitle>
          <TabsList>
            <TabsTrigger value="gainers">Gainers</TabsTrigger>
            <TabsTrigger value="losers">Losers</TabsTrigger>
          </TabsList>
        </CardHeader>
        <div className="px-6 pb-6">
          <TabsContent value="gainers" className="mt-0 space-y-2.5">{gainers.length ? gainers.map((r) => <MoverRow key={r.sym} {...r} />) : <Empty />}</TabsContent>
          <TabsContent value="losers" className="mt-0 space-y-2.5">{losers.length ? losers.map((r) => <MoverRow key={r.sym} {...r} />) : <Empty />}</TabsContent>
          <p className="mt-3 text-center text-xs text-muted-foreground">{universe || liveUniverse || 'Nifty 100 universe'} · top {limit}</p>
        </div>
      </Tabs>
    </Card>
  )
}

function Empty() {
  return <p className="rounded-2xl bg-muted px-4 py-8 text-center text-sm text-muted-foreground">Waiting for live data from Zerodha.</p>
}

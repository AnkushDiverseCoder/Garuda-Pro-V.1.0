import { useSearchParams } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { Alert, Button, Select, Skeleton } from '@/components/ui'
import { KiteGate, SymbolPicker } from '@/components/common'
import { useChainUnderlyings, useOptionChain } from '@/hooks/useOptionChain'
import { OptionChainView } from '@/widgets'

/* Option Chain (owner, 11 Dec 2026: sections A–D, Nifty50 / BankNifty /
   Sensex + every F&O stock, whole team). ?u=NIFTY&e=YYYY-MM-DD */
function Chain() {
  const [params, setParams] = useSearchParams()
  const u = (params.get('u') || 'NIFTY').toUpperCase()
  const e = params.get('e') || ''
  const { indices, stocks } = useChainUnderlyings()
  const { data, state, error, reload } = useOptionChain(u, e)
  const pick = (v) => setParams({ u: v })
  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {(indices.length ? indices : [{ id: 'NIFTY', label: 'NIFTY 50' }, { id: 'BANKNIFTY', label: 'NIFTY BANK' }, { id: 'SENSEX', label: 'SENSEX' }]).map((i) => (
          <Button key={i.id} size="sm" variant={u === i.id ? 'ink' : 'outline'} onClick={() => pick(i.id)}>{i.label}</Button>
        ))}
        <SymbolPicker className="min-w-0" list={stocks} placeholder="Any F&O stock…" action="Open" onPick={pick} />
        {data?.expiries?.length > 0 && (
          <Select value={data.expiry} onChange={(ev) => setParams({ u, e: ev.target.value })} aria-label="Expiry" className="w-44">
            {data.expiries.map((x) => <option key={x} value={x}>Expiry {x}</option>)}
          </Select>
        )}
        <Button size="sm" variant="outline" onClick={() => reload()} disabled={state === 'loading'}><RefreshCw className={state === 'loading' ? 'animate-spin' : ''} />Refresh</Button>
      </div>
      {state === 'loading' && !data && <Skeleton className="h-[480px] w-full rounded-2xl" />}
      {error && <Alert tone="danger" title={error} />}
      {data?.baseline_fetched_now && <Alert tone="info" title="First look today: yesterday's OI was just fetched for these contracts, so the first load is slower. Next refreshes are quick." />}
      {data && <OptionChainView data={data} />}
    </div>
  )
}

export default function OptionChain() {
  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Option Chain</h1>
        <p className="text-sm text-muted-foreground">Live chain with OI, change and IV; where the support and resistance walls are, and what traders built today. Refreshes every minute · no AI cost.</p>
      </div>
      <KiteGate what="the Option Chain"><Chain /></KiteGate>
    </div>
  )
}

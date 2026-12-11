import { useState } from 'react'
import { Layers } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton, Table, TBody, TD, TH, THead, TR, Tabs, TabsList, TabsTrigger } from '@/components/ui'
import { MoodChip, SignedNum, fmtIn, niceDate } from '@/components/common'
import { useFiiDii } from '@/hooks/useFlows'

/* The full split: for each group, long / short / net in every instrument,
   with the change since the day before. Two views: open positions, or that
   day's trading. Numbers are contracts (NSE does not give rupees here). */
export function ParticipantSplit({ date = '', className }) {
  const { parties, asOf, prevDate, state } = useFiiDii(date)
  const [who, setWho] = useState('FII')
  const [mode, setMode] = useState('oi')
  if (!parties.length) return state === 'loading' ? <Skeleton className={cn('h-96 w-full rounded-3xl', className)} /> : null
  const p = parties.find((x) => x.key === who) || parties[0]
  const rows = (mode === 'oi' ? p.oi : p.vol) || []
  const showChg = mode === 'oi' && rows.some((r) => r.net_chg != null)
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Layers className="size-5" />Full split by group</h3>
        <span className="text-xs text-muted-foreground">F&amp;O contracts · {niceDate(asOf)}{showChg && prevDate ? ` · change vs ${niceDate(prevDate)}` : ''}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Tabs value={who} onValueChange={setWho}>
          <TabsList aria-label="Group">
            {parties.map((x) => <TabsTrigger key={x.key} value={x.key}>{x.label}</TabsTrigger>)}
          </TabsList>
        </Tabs>
        <Tabs value={mode} onValueChange={setMode} className="sm:ml-auto">
          <TabsList aria-label="What to show">
            <TabsTrigger value="oi">Open positions</TabsTrigger>
            <TabsTrigger value="vol" disabled={!p.vol}>Today’s trading</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <b className="text-foreground">{p.label}</b><span>{p.who}</span><MoodChip mood={p.view.mood} strength={p.view.strength} />
      </div>
      <Table wrapperClassName="mt-2">
        <THead><tr>
          <TH>Instrument</TH><TH className="text-right">Long (bought)</TH><TH className="text-right">Short (sold)</TH><TH className="text-right">Net</TH>
          <TH className="w-40">Long share</TH>
          {showChg && <><TH className="text-right">Long added</TH><TH className="text-right">Short added</TH><TH className="text-right">Net change</TH></>}
        </tr></THead>
        <TBody>
          {rows.map((r) => {
            const share = r.long + r.short ? (r.long / (r.long + r.short)) * 100 : null
            // +1: gains when the market rises (futures, calls) · −1: puts · 0: Total (mixed)
            const dir = r.label === 'Total' ? 0 : r.label.includes('puts') ? -1 : 1
            const fx = (v, side = 1) => (v == null ? undefined : Math.sign(v) * dir * side)
            return (
              <TR key={r.label} className={cn(r.label === 'Total' && 'font-semibold [&>td]:border-t [&>td]:border-border')}>
                <TD><b>{r.label}</b></TD>
                <TD className="text-right tabular-nums">{fmtIn(r.long)}</TD>
                <TD className="text-right tabular-nums">{fmtIn(r.short)}</TD>
                <TD className="text-right font-semibold"><SignedNum v={r.net} effect={fx(r.net)} /></TD>
                <TD>
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-foreground/60" style={{ width: `${share ?? 0}%` }} /></div>
                    <span className="w-9 text-right text-[11px] tabular-nums text-muted-foreground">{share == null ? '—' : `${share.toFixed(0)}%`}</span>
                  </div>
                </TD>
                {showChg && <>
                  <TD className="text-right"><SignedNum v={r.long_chg} effect={fx(r.long_chg)} /></TD>
                  <TD className="text-right"><SignedNum v={r.short_chg} effect={fx(r.short_chg, -1)} /></TD>
                  <TD className="text-right font-semibold"><SignedNum v={r.net_chg} effect={fx(r.net_chg)} /></TD>
                </>}
              </TR>
            )
          })}
        </TBody>
      </Table>
      <p className="mt-3 text-[11px] text-muted-foreground">Colours show the effect on the market, not the sign: green = positions that gain if the market rises (futures and calls bought, puts sold), red = positions that gain if it falls (puts bought, futures and calls sold). “Total” mixes both, so it is not coloured.</p>
    </Card>
  )
}

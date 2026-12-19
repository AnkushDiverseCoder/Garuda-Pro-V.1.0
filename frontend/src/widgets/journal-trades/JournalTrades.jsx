import { Fragment, useState } from 'react'
import { ChevronDown, ChevronRight, DoorOpen, Image as ImageIcon, Pencil, Radar, RefreshCw, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'
import { holdText, inr, num, plPill, plTone, when } from '@/lib/journal'
import { TradePictures } from './TradePictures'

const RESULT = {
  win: ['Won', 'bg-success text-white'],
  loss: ['Lost', 'bg-danger text-white'],
  flat: ['Flat', 'bg-muted text-foreground'],
}
const SCAN_RES = { win: ['won', 'text-success'], loss: ['lost', 'text-danger'], flat: ['flat', ''], 'no-trade': ['no trade', ''], pending: ['waiting', ''], unchecked: ['not checkable', ''] }

function LegChip({ l }) {
  const sell = l.side === 'SELL'
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold', sell ? 'bg-danger-soft text-danger' : 'bg-success-soft text-success')}>
      {sell ? 'SELL' : 'BUY'} <span className="font-normal text-foreground/80">{num(l.qty, 0)} ×</span> {l.symbol}
    </span>
  )
}

/* Best / worst while held, and what holding on would have made
   (trade.excursion, worked out from Zerodha 5-minute candles). */
function TableBox({ t, onMeasure }) {
  const [busy, setBusy] = useState(false)
  const x = t.excursion
  if (t.status !== 'Closed' || t.style !== 'Intraday') return null
  const run = onMeasure && (async () => { setBusy(true); await onMeasure(t); setBusy(false) })
  const btn = run && (
    <Button size="sm" variant="outline" className="h-7" disabled={busy} onClick={run}><RefreshCw className={cn(busy && 'animate-spin')} />{busy ? 'Working out…' : x?.status === 'ok' ? 'Again' : 'Work it out'}</Button>
  )
  if (x?.status !== 'ok') {
    return (
      <div className="mt-2 rounded-xl border border-dashed border-border px-3 py-2">
        <p className="font-semibold">Money left on the table</p>
        <p className="text-muted-foreground">{x?.how || 'Worked out by itself in the evening, from Zerodha 5-minute prices.'}</p>
        {btn && <div className="mt-1.5">{btn}</div>}
      </div>
    )
  }
  const rows = [['Best while held', x.best, x.best_price != null ? `${num(x.best_price)} at ${x.best_at}` : x.best_at],
    ['Worst while held', x.worst, x.worst >= 0 ? 'never went below your entry' : x.worst_price != null ? `${num(x.worst_price)} at ${x.worst_at}` : x.worst_at],
    ['You made (before charges)', x.gross, ''],
    ['If you had held on', x.held, `${x.held_how} · ${x.held_at}`]]
  return (
    <div className="mt-2 rounded-xl bg-muted/60 px-3 py-2">
      <div className="flex items-center justify-between gap-2"><p className="font-semibold">Money left on the table</p>{btn}</div>
      {rows.map(([k, v, note]) => (
        <div key={k} className="mt-1 flex justify-between gap-3">
          <span className="text-muted-foreground">{k}{note ? <span className="block text-[10px]">{note}</span> : null}</span>
          <span className={cn('font-semibold tabular-nums', plTone(v))}>{inr(v, { sign: true })}</span>
        </div>
      ))}
      <p className={cn('mt-1.5 border-t border-border/60 pt-1.5 font-bold', x.left > 0 ? 'text-danger' : x.left < 0 ? 'text-success' : '')}>
        {x.left > 0 ? `Exiting when you did left ${inr(x.left)} on the table.` : x.left < 0 ? `Exiting when you did saved ${inr(-x.left)}.` : 'Holding on would have made the same.'}
      </p>
    </div>
  )
}

function Detail({ t, onMeasure, readOnly }) {
  return (
    <div className="grid gap-4 p-4 lg:grid-cols-3">
      <div className="lg:col-span-2">
        <p className="mb-1 text-xs font-semibold text-muted-foreground">Legs</p>
        <table className="w-full text-xs">
          <thead><tr className="text-left text-muted-foreground [&>th]:py-1 [&>th]:font-medium"><th>Side</th><th>Contract</th><th>Qty</th><th>Entry</th><th>Exit</th><th className="text-right">P&L</th></tr></thead>
          <tbody>
            {t.legs.map((l, i) => {
              const pl = l.exit != null ? (l.exit - l.entry) * l.qty * (l.side === 'BUY' ? 1 : -1) : null
              return (
                <tr key={i} className="border-t border-border/60">
                  <td className={cn('py-1.5 font-bold', l.side === 'SELL' ? 'text-danger' : 'text-success')}>{l.side}</td>
                  <td>{l.symbol}{l.expiry ? <span className="text-muted-foreground"> · {l.expiry}</span> : null}</td>
                  <td className="tabular-nums">{num(l.qty, 0)}</td>
                  <td className="tabular-nums">{num(l.entry)}</td>
                  <td className="tabular-nums">{l.exit != null ? num(l.exit) : <span className="text-muted-foreground">open</span>}</td>
                  <td className="text-right font-semibold tabular-nums">{pl != null ? <span className={plPill(pl)}>{inr(pl, { sign: true })}</span> : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {t.notes && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-muted/60 px-3 py-2 text-xs">{t.notes}</p>}
        <TradePictures trade={t} readOnly={readOnly} />
      </div>
      <div className="space-y-1.5 text-xs">
        {[['Stop loss', t.stop_loss != null ? num(t.stop_loss) : '—'], ['Target', t.target != null ? num(t.target) : '—'],
          ['Risk', t.risk_inr ? inr(t.risk_inr) : '—'],
          ['Planned R', t.planned_r ? `${t.planned_r}R` : '—'], ['Got', t.r_multiple != null ? `${t.r_multiple > 0 ? '+' : ''}${t.r_multiple}R${t.planned_r && t.r_multiple > 0 ? ` (${Math.round((t.r_multiple / t.planned_r) * 100)}% of plan)` : ''}` : '—'],
          ['Gross P&L', t.gross_pl != null ? inr(t.gross_pl, { sign: true }) : '—'],
          ['Charges', `${inr(t.charges, { dp: 2 })}${t.charges_auto ? ' (auto)' : ''}`], ['Held', holdText(t.hold_min)],
          ['Source', t.source || 'Manual']].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 border-b border-border/50 pb-1"><span className="text-muted-foreground">{k}</span><span className="font-semibold tabular-nums">{v}</span></div>
        ))}
        {t.scan && (
          <div className="mt-2 rounded-xl bg-primary-soft px-3 py-2">
            <p className="flex items-center gap-1 font-semibold"><Radar className="size-3.5" />{t.scan.missing ? 'Scan report removed' : t.scan.title}</p>
            {!t.scan.missing && <p className="text-muted-foreground">{t.scan.when} · said <b className="text-foreground">{t.scan.decision || '—'}</b></p>}
            {t.scan.result && <p>Evening check: <b className={SCAN_RES[t.scan.result]?.[1]}>{SCAN_RES[t.scan.result]?.[0] || t.scan.result}</b>{t.scan.result_pnl != null ? ` ${inr(t.scan.result_pnl, { sign: true })}` : ''}</p>}
          </div>
        )}
        <TableBox t={t} onMeasure={onMeasure} />
      </div>
    </div>
  )
}

/* The journal's trade list. Click a row for its legs and details.
   `readOnly` hides edit / close / delete (Admin viewing a member). */
export function JournalTrades({ trades, onEdit, onClose, onDelete, onMeasure, readOnly = false, focusId, className }) {
  const [open, setOpen] = useState(() => new Set(focusId ? [focusId] : []))
  const toggle = (id) => setOpen((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  if (!trades?.length) {
    return <div className={cn('rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center text-sm text-muted-foreground', className)}>No trades in this period. Use <b>Add trade</b>, <b>Import</b>, or <b>Log this trade</b> on a scan report.</div>
  }
  return (
    <div className={cn('overflow-x-auto rounded-2xl border border-border/60 bg-card shadow-soft', className)}>
      <table className="w-full min-w-[1080px] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-[11px] uppercase tracking-wide text-muted-foreground [&>th]:px-3 [&>th]:py-3 [&>th]:font-semibold">
            <th className="w-6" /><th>Entry</th><th>Trade</th><th>Style · strategy</th><th className="text-right">Risk</th><th className="text-right">Net P&L</th><th className="text-right">R</th><th>Result</th><th>Discipline</th><th>Scan</th>{!readOnly && <th className="text-right">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {trades.map((t) => {
            const isOpen = open.has(t.id)
            const res = RESULT[t.result]
            return (
              <Fragment key={t.id}>
                <tr onClick={() => toggle(t.id)} className={cn('cursor-pointer border-b border-border/50 align-top transition-colors hover:bg-muted/40 [&>td]:px-3 [&>td]:py-3', isOpen && 'bg-muted/40')}>
                  <td className="text-muted-foreground">{isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}</td>
                  <td className="whitespace-nowrap">
                    <p className="font-semibold">{when(t.entry_at)}</p>
                    <p className="text-[11px] text-muted-foreground">{t.exit_at ? `out ${when(t.exit_at)}` : 'still open'}</p>
                  </td>
                  <td>
                    <p className="font-bold">{t.underlying} <span className="text-[11px] font-medium text-muted-foreground">{t.segment}</span>
                      {t.images?.length > 0 && <span className="ml-1.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground" title="Chart pictures"><ImageIcon className="size-3" />{t.images.length}</span>}</p>
                    <div className="mt-1 flex max-w-sm flex-wrap gap-1">{t.legs.slice(0, 4).map((l, i) => <LegChip key={i} l={l} />)}{t.legs.length > 4 && <span className="text-[11px] text-muted-foreground">+{t.legs.length - 4}</span>}</div>
                  </td>
                  <td className="whitespace-nowrap"><p>{t.style}</p><p className="text-[11px] text-muted-foreground">{t.strategy || '—'}</p></td>
                  <td className="whitespace-nowrap text-right tabular-nums">{t.risk_inr ? inr(t.risk_inr) : <span className="text-muted-foreground">—</span>}</td>
                  <td className="whitespace-nowrap text-right font-bold tabular-nums">{t.net_pl != null ? <span className={plPill(t.net_pl)}>{inr(t.net_pl, { sign: true })}</span> : <span className="font-normal text-muted-foreground">open</span>}</td>
                  <td className="whitespace-nowrap text-right tabular-nums">
                    <p className={cn('font-semibold', plTone(t.r_multiple))}>{t.r_multiple != null ? `${t.r_multiple > 0 ? '+' : ''}${t.r_multiple}R` : '—'}</p>
                    {t.planned_r && <p className="text-[11px] text-muted-foreground" title="Planned R: (target − entry) ÷ (entry − stop loss)">plan {t.planned_r}R</p>}
                  </td>
                  <td>{res ? <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] font-bold', res[1])}>{res[0]}</span> : <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold">Open</span>}</td>
                  <td>
                    <div className="flex max-w-[14rem] flex-wrap gap-1">
                      {t.emotion && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{t.emotion}</span>}
                      {t.mistakes.map((m) => <span key={m} className="rounded-full bg-danger-soft px-2 py-0.5 text-[11px] text-danger">{m}</span>)}
                      {!t.emotion && !t.mistakes.length && <span className="text-[11px] text-muted-foreground">—</span>}
                    </div>
                  </td>
                  <td>
                    {t.scan ? (
                      <div className="text-[11px]">
                        <p className="font-semibold">{t.scan_followed === 'changed' ? 'Changed the scan' : 'Followed the scan'}</p>
                        {t.scan.result && <p className="text-muted-foreground">scan <b className={SCAN_RES[t.scan.result]?.[1]}>{SCAN_RES[t.scan.result]?.[0]}</b>{t.scan.result_pnl != null ? ` ${inr(t.scan.result_pnl, { sign: true })}` : ''}</p>}
                      </div>
                    ) : <span className="whitespace-nowrap text-[11px] text-muted-foreground">own trade{t.setup ? ` · ${t.setup}` : ''}</span>}
                  </td>
                  {!readOnly && (
                    <td className="whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                      {t.status === 'Open' && <Button size="sm" variant="ink" className="mr-1 h-8" onClick={() => onClose?.(t)}><DoorOpen />Close</Button>}
                      <Button size="icon" variant="ghost" className="size-8" title="Edit" onClick={() => onEdit?.(t)}><Pencil /></Button>
                      <Button size="icon" variant="ghost" className="size-8 text-danger" title="Delete" onClick={() => onDelete?.(t)}><Trash2 /></Button>
                    </td>
                  )}
                </tr>
                {isOpen && <tr className="border-b border-border/60 bg-muted/20"><td colSpan={readOnly ? 10 : 11}><Detail t={t} onMeasure={readOnly ? null : onMeasure} readOnly={readOnly} /></td></tr>}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

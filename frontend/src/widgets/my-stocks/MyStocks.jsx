import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, ChevronRight, Download, Loader2, MoreHorizontal, Plus, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  Badge, Button, Card, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Donut, Input, Label, Skeleton, toneBg,
} from '@/components/ui'
import { MyStockDialog, PersonPicker, SignedNum, TvLink, fmtIn } from '@/components/common'
import { STEPS, dayText, loadZerodhaHoldings, ltcgInfo, ltcgNote, pairOf, strongLostText, useMyStocks } from '@/hooks/useMyStocks'

/* My Analysis → Part 3 "My Stocks" (owner, 18 Dec 2026): the stocks I bought, each with
   its next step after the close. Each person sees their own; the Admin can pick a person. */
const rs = (v, d = 2) => (v == null ? '—' : `₹${fmtIn(v, d)}`)
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

function SellDialog({ row, onClose, onSell }) {
  const [f, setF] = useState({ date: today(), qty: '', price: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((o) => ({ ...o, [k]: e.target.value }))
  const go = async () => {
    if (!(Number(f.qty) > 0) || !(Number(f.price) > 0)) return setErr('Please fill in quantity and price.')
    setBusy(true)
    const res = await onSell(row.id, { ...f, qty: Number(f.qty), price: Number(f.price) })
    setBusy(false)
    if (res?.error || res?._error) return setErr(res.error || 'Could not save — please try again.')
    onClose()
  }
  const pnl = Number(f.qty) > 0 && Number(f.price) > 0 ? (Number(f.price) - row.price) * Number(f.qty) : null
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sold {row.symbol}</DialogTitle>
          <DialogDescription>You hold {fmtIn(row.left)} shares bought at {rs(row.price)}. Record a part or full sale.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2 space-y-1"><Label htmlFor="sd-date">Date</Label><Input id="sd-date" type="date" max={today()} value={f.date} onChange={set('date')} /></div>
          <div className="space-y-1">
            <Label htmlFor="sd-qty">Quantity</Label>
            <Input id="sd-qty" type="number" min="1" max={row.left} value={f.qty} onChange={set('qty')} />
            <button type="button" className="text-xs underline" onClick={() => setF((o) => ({ ...o, qty: String(row.left) }))}>All {fmtIn(row.left)}</button>
          </div>
          <div className="space-y-1"><Label htmlFor="sd-price">Price (₹)</Label><Input id="sd-price" type="number" step="0.05" min="0" value={f.price} onChange={set('price')} /></div>
        </div>
        {pnl != null && <p className="mt-3 text-sm">Profit / loss on this sale (₹): <SignedNum v={pnl} d={0} className="font-semibold" /></p>}
        {err && <p className="mt-3 text-sm text-danger" role="alert">{err}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={go} disabled={busy}>{busy && <Loader2 className="animate-spin" />}Save sale</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* Where the money is (donut, value now by stock) and which stock makes or loses money (bars). */
const SLOT = ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'chart-6']
function PortfolioCharts({ rows }) {
  const by = {}
  rows.forEach((r) => {
    const k = r.symbol
    by[k] = by[k] || { symbol: k, value: 0, invested: 0, pnl: 0 }
    by[k].value += r.value || 0; by[k].invested += r.invested || 0; by[k].pnl += r.open_pnl || 0
  })
  const list = Object.values(by).sort((a, b) => b.value - a.value)
  if (!list.length) return null
  const total = list.reduce((s, x) => s + x.value, 0) || 1
  const top = list.slice(0, 6), rest = list.slice(6)
  const segs = [...top.map((x, i) => ({ ...x, tone: SLOT[i] })),
    ...(rest.length ? [{ symbol: `Other (${rest.length})`, value: rest.reduce((s, x) => s + x.value, 0), tone: 'muted' }] : [])]
  const pl = [...list].sort((a, b) => b.pnl - a.pnl)
  const maxAbs = Math.max(...pl.map((x) => Math.abs(x.pnl)), 1)
  return (
    <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
      <div className="rounded-2xl bg-muted/60 p-3">
        <p className="text-xs font-medium text-muted-foreground">Where your money is — value now</p>
        <div className="mt-2 flex flex-wrap items-center gap-4">
          <Donut segments={segs} size={132} thickness={18} centerTop="Value" centerBottom={`₹${fmtIn(total / 1e5, 2)} L`} />
          <ul className="min-w-0 flex-1 space-y-1 text-sm">
            {segs.map((s) => (
              <li key={s.symbol} className="flex items-center gap-2 tabular-nums">
                <span className={cn('size-2.5 shrink-0 rounded-full', toneBg(s.tone))} />
                <span className="min-w-0 flex-1 truncate font-medium">{s.symbol}</span>
                <span className="text-muted-foreground">{fmtIn((s.value / total) * 100, 1)}%</span>
                <span className="w-24 text-right">{rs(s.value, 0)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="rounded-2xl bg-muted/60 p-3">
        <p className="text-xs font-medium text-muted-foreground">Open profit / loss by stock</p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {pl.slice(0, 8).map((x) => (
            <li key={x.symbol} className="grid grid-cols-[5.5rem_1fr_5.5rem] items-center gap-2 tabular-nums">
              <span className="truncate font-medium">{x.symbol}</span>
              <span className="relative h-3 rounded-full bg-card">
                <span className="absolute inset-y-0 left-1/2 w-px bg-border" />
                <span className={cn('absolute inset-y-0.5 rounded-full', x.pnl >= 0 ? 'left-1/2 bg-success/60' : 'right-1/2 bg-danger/60')}
                  style={{ width: `${(Math.abs(x.pnl) / maxAbs) * 50}%` }} />
              </span>
              <span className="text-right"><SignedNum v={x.pnl} d={0} /></span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-muted-foreground">Green = profit, red = loss, at today's price (LTP when connected). Cash and MTF rows of one stock are added together.</p>
      </div>
    </div>
  )
}

/* Pick an old holding from my own Zerodha account (cash and MTF shown apart). */
function ZerodhaPicker({ onClose, onPick }) {
  const [d, setD] = useState(null)
  useEffect(() => { loadZerodhaHoldings().then(setD) }, [])
  const err = !d ? '' : d._offline ? 'The Garuda server is not reachable.' : d._error ? 'Could not read your holdings — please try again.' : d.error
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add from my Zerodha holdings</DialogTitle>
          <DialogDescription>Pick a stock you already hold. Quantity and average price are filled in; you choose the pair and the stop. Cash and MTF parts are added separately because their average prices differ.</DialogDescription>
        </DialogHeader>
        {!d && <Skeleton className="h-40 w-full rounded-2xl" />}
        {err && <p className="text-sm text-danger" role="alert">{err}</p>}
        {d && !err && !d.rows?.length && <p className="text-sm text-muted-foreground">No stocks in your holdings.</p>}
        <div className="space-y-1.5">
          {(d?.rows || []).map((h) => (
            <button key={`${h.symbol}:${h.funding}`} type="button" disabled={h.added} onClick={() => onPick(h)}
              className="flex w-full items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-left text-sm hover:bg-muted/60 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="min-w-0 flex-1"><b>{h.symbol}</b> <span className="text-xs text-muted-foreground">{h.company}</span></span>
              <Badge variant={h.funding === 'mtf' ? 'butter' : 'muted'}>{h.funding === 'mtf' ? 'MTF' : 'Cash'}</Badge>
              <span className="tabular-nums text-xs">{fmtIn(h.qty)} × {rs(h.avg)}</span>
              {h.added && <span className="text-[11px] text-muted-foreground">added</span>}
            </button>
          ))}
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Row({ r, mine, member, onEdit, onSell, onDelete }) {
  const p = pairOf(r.pair)
  const c = r.check || {}
  const s = STEPS[c.step]
  const href = `/app/analysis/mine/stock/${r.id}${member && member !== 'all' ? `?member=${member}` : r.owner && !mine ? `?member=${r.owner}` : ''}`
  return (
    <div className={cn('flex items-stretch rounded-2xl border border-border/70 bg-card', r.closed && 'opacity-70')}>
      <Link to={href} className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-1.5 p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[minmax(9rem,1.2fr)_1fr_1fr_1fr_minmax(11rem,1.6fr)] sm:items-center">
        <span className="min-w-0">
          <span className="flex items-center gap-1"><b className="truncate">{r.symbol}</b><TvLink name={r.symbol} tf={p.tvTf} /></span>
          <span className="block truncate text-xs text-muted-foreground">{p.label} · {p.tf}{r.owner_name && !mine ? ` · ${r.owner_name}` : ''}</span>
        </span>
        <span className="tabular-nums">
          <span className="block text-xs text-muted-foreground">Bought {dayText(r.buy_date)}</span>
          {fmtIn(r.left)} × {rs(r.price)}
        </span>
        <span className="tabular-nums">
          <span className="block text-xs text-muted-foreground">{r.ltp ? `LTP ${r.ltp_at || ''}` : c.as_of ? `Close ${dayText(c.as_of)}` : 'Price now'}</span>
          {r.price_now != null ? rs(r.price_now) : '—'}
        </span>
        <span className="tabular-nums">
          <span className="block text-xs text-muted-foreground">{r.closed ? 'Booked P&L' : 'P&L'}</span>
          {r.closed ? <SignedNum v={r.booked} d={0} /> : r.price_now != null ? <><SignedNum v={r.open_pnl} d={0} /> <span className="text-xs text-muted-foreground">({r.open_pct >= 0 ? '+' : '−'}{fmtIn(Math.abs(r.open_pct), 1)}%)</span></> : '—'}
        </span>
        <span className="col-span-2 flex flex-wrap items-center gap-1.5 sm:col-span-1">
          {r.closed ? <Badge variant="muted">Sold</Badge>
            : s ? <Badge variant={s.tone}>{s.label}</Badge>
              : <Badge variant="muted">Next step: after the next check</Badge>}
          {!r.closed && <span className="text-xs text-muted-foreground tabular-nums">Stop <b className="text-danger">{rs(r.stop)}</b></span>}
          {!r.closed && s && !r.fresh && <span className="text-[11px] text-muted-foreground">not updated today</span>}
          {r.strong_lost ? <Badge variant="butter" title={strongLostText(r)}>No longer Strong · since {dayText(r.strong_lost.date)}</Badge>
            : !r.strong && <Badge variant="sand" title="The rules were tested on Strong companies only">Not a Strong company</Badge>}
          {(() => {
            const t = ltcgInfo(r)
            if (!t) return null
            return t.long ? <Badge variant="muted" title={ltcgNote(r)}>Long-term</Badge>
              : <Badge variant={t.days <= 60 ? 'ink' : 'muted'} title={ltcgNote(r)}>Long-term {t.days <= 60 ? `in ${t.days} day${t.days === 1 ? '' : 's'}` : `from ${dayText(t.date)}`}</Badge>
          })()}
          {r.funding === 'mtf' && <Badge variant="butter" title="Bought with Zerodha margin funding — interest every day">MTF</Badge>}
          {r.old && <Badge variant="muted" title={`Rules started on ${dayText(r.track_from)}`}>Old holding</Badge>}
          {r.addon && <Badge variant="sand" title="Bought more on a fresh ENTRY, with its own stop">Add-on</Badge>}
          {!r.closed && (r.legs || []).filter((l) => !l.closed).map((l) => <Badge key={l.id} variant="sand" title={`Expiry ${l.expiry}`}>{l.side === 'sell' ? 'Sold' : 'Bought'} {l.strike} {l.type}</Badge>)}
          {!r.closed && r.addon_box?.allowed && <Badge variant="success" title={`Fresh ENTRY ${dayText(r.addon_box.date)} at ${rs(r.addon_box.price)} — above your average`}>Add-on allowed</Badge>}
        </span>
      </Link>
      <div className="flex items-center gap-1 pr-2">
        {mine && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={`Actions for ${r.symbol}`}><MoreHorizontal /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {!r.closed && <DropdownMenuItem onSelect={() => onSell(r)}>Sold (part or full)</DropdownMenuItem>}
              <DropdownMenuItem onSelect={() => onEdit(r)}>Edit</DropdownMenuItem>
              <DropdownMenuItem destructive onSelect={() => onDelete(r)}>Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </div>
    </div>
  )
}

export function MyStocks({ className }) {
  const [member, setMember] = useState('')
  const m = useMyStocks(member)
  const [dlg, setDlg] = useState(null)          // { edit } | {} for add
  const [selling, setSelling] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [picking, setPicking] = useState(false)
  const [showSold, setShowSold] = useState(false)
  const mine = !member
  const t = m.totals
  const rows = m.rows.filter((r) => showSold || !r.closed)
  const lost = m.rows.filter((r) => !r.closed && r.strong_lost)

  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto flex items-center gap-2 text-lg font-semibold"><Briefcase className="size-5" />Stocks I bought</h3>
        {m.people.length > 0 && <PersonPicker people={m.people} value={member} onChange={setMember} teamLabel="Whole team" />}
        {mine && <Button size="sm" variant="outline" onClick={() => setPicking(true)}><Download />From my Zerodha</Button>}
        {mine && <Button size="sm" onClick={() => setDlg({})}><Plus />Add a stock</Button>}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Stocks you bought, with one next step after each close: hold, exit or book profit. It uses the same rules as the Part 2 test.
        Use “I bought this” on a Part 2 ENTRY, add any NSE stock here, or bring in a stock you have held for a long time with “From my Zerodha”.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {[['Money invested', rs(t.invested, 0)], ['Value now', rs(t.value, 0)],
          ['Open P&L', <SignedNum key="p" v={t.open_pnl || 0} d={0} />], ['Need action today', `${t.act || 0} of ${t.open || 0}`]].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-muted/60 p-3">
            <p className="text-xs text-muted-foreground">{k}</p>
            <p className="text-lg font-semibold tabular-nums">{v}</p>
          </div>
        ))}
      </div>

      <PortfolioCharts rows={m.rows.filter((r) => !r.closed)} />

      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-sm">
        <span className="mr-auto">
          {m.building ? `Working out the next step: ${m.done} of ${m.total || '…'} stocks…`
            : m.checkedAt ? `Next step worked out ${m.checkedAt} IST` : 'Next step not worked out yet.'}
          {t.booked ? <> · booked P&L <SignedNum v={t.booked} d={0} /></> : null}
        </span>
        <Button variant="outline" size="sm" onClick={m.check} disabled={m.building}>
          {m.building ? <Loader2 className="animate-spin" /> : <RefreshCw />}Check now
        </Button>
      </div>
      {m.note && <p className="mt-2 text-sm text-muted-foreground">{m.note}</p>}
      {!!lost.length && (
        <div className="mt-3 rounded-2xl bg-primary-soft px-3 py-2 text-sm">
          <b>{lost.length === 1 ? '1 stock you hold is' : `${lost.length} stocks you hold are`} no longer Strong in Part 1:</b>{' '}
          {lost.map((r, i) => <span key={`${r.owner}:${r.id}`}>{i ? ', ' : ''}<b>{r.symbol}</b> <span className="text-muted-foreground">(since {dayText(r.strong_lost.date)})</span></span>)}.
          <span className="block text-muted-foreground">Keep following the next step — the chart rules still decide the exit (selling on a grade drop was never tested). Do not buy more of these, and see why in Part 1.</span>
        </div>
      )}

      <div className="mt-3 space-y-2">
        {m.state === 'loading' && !m.rows.length && <Skeleton className="h-32 w-full rounded-2xl" />}
        {m.state !== 'loading' && !rows.length && (
          <p className="rounded-2xl bg-muted/60 p-6 text-center text-sm text-muted-foreground">
            {m.rows.length ? 'No open stock.' : mine ? 'No stock yet. Press “Add a stock”, or “I bought this” on a Part 2 ENTRY.' : 'No stock in this list.'}
          </p>
        )}
        {rows.map((r) => (
          <Row key={`${r.owner}:${r.id}`} r={r} mine={mine} member={member} onEdit={(x) => setDlg({ edit: x })} onSell={setSelling} onDelete={setDeleting} />
        ))}
      </div>
      {t.closed > 0 && (
        <button type="button" className="mt-2 text-sm underline" onClick={() => setShowSold((v) => !v)}>
          {showSold ? 'Hide' : 'Show'} sold stocks ({t.closed})
        </button>
      )}

      <MyStockDialog open={!!dlg} onOpenChange={(o) => !o && setDlg(null)} edit={dlg?.edit} start={dlg?.start} />
      {picking && <ZerodhaPicker onClose={() => setPicking(false)}
        onPick={(h) => { setPicking(false); setDlg({ start: { symbol: h.symbol, qty: h.qty, price: h.avg, funding: h.funding, old: true } }) }} />}
      {selling && <SellDialog row={selling} onClose={() => setSelling(null)} onSell={m.sell} />}
      {deleting && (
        <Dialog open onOpenChange={(o) => !o && setDeleting(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete {deleting.symbol}?</DialogTitle>
              <DialogDescription>This removes the stock and its step history from My Stocks. It cannot be undone. (If you sold it, use “Sold” instead, so the P&L is kept.)</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleting(null)}>Cancel</Button>
              <Button variant="danger" onClick={async () => { await m.remove(deleting.id); setDeleting(null) }}>Delete</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  )
}

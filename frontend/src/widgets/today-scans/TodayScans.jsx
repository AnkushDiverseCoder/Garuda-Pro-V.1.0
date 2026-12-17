import { Link } from 'react-router-dom'
import { ArrowUpRight, Radar } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Card, Skeleton } from '@/components/ui'
import { PersonPicker } from '@/components/common'
import { useScanBoard } from '@/hooks/useScanBoard'

const TARGETS = [['NIFTY', 'Nifty50', 'nifty'], ['BANKNIFTY', 'BankNifty', 'banknifty'], ['SENSEX', 'Sensex', 'sensex'], ['STOCK', 'Stock (F&O)', 'stock']]
const SIDES = [['buying', 'Options Buying'], ['selling', 'Options Selling']]
const todayIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

/* Calendar days between a scan's IST date and today (0 = today). */
function daysAgo(iso) {
  const d = new Date(iso)
  if (!iso || isNaN(d)) return null
  const day = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  return Math.round((new Date(todayIso() + 'T00:00:00') - new Date(day + 'T00:00:00')) / 86_400_000)
}
const agoText = (n) => (n === 1 ? '1 day ago' : `${n} days ago`)
const shortDate = (iso) => new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' })

function when(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d)) return ''
  const t = d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true })
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === todayIso()
    ? `Today ${t}` : `${d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short' })} ${t}`
}

const clock = (iso) => (isNaN(new Date(iso)) ? '' : new Date(iso).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }))

function Result({ x, decision, runAt }) {
  if (!decision || decision.includes('NO TRADE')) return null
  if (x?.status === 'win' || x?.status === 'loss') {
    const won = x.status === 'win'
    return (
      <span className={cn('rounded-md px-1.5 py-0.5 text-[11px] font-bold', won ? 'bg-success-soft text-success' : 'bg-danger-soft text-danger')}>
        {won ? 'Won' : 'Lost'} {x.pnl_inr != null ? `${x.pnl_inr > 0 ? '+' : '−'}₹${Math.abs(x.pnl_inr).toLocaleString('en-IN')}` : ''}
      </span>
    )
  }
  if (x?.status === 'pending') return <span className="text-[11px] text-muted-foreground" title={x.how}>result waiting — checks by itself once Zerodha is connected</span>
  if (String(runAt || '').slice(0, 10) === todayIso()) return <span className="text-[11px] text-muted-foreground">result after 3:45 pm</span>
  return null
}

/* One person's latest report on every Options Buying / Selling tab (owner,
   17 Dec 2026: the person looking by default; the picker shows a teammate or
   the whole team, and chips mark who scanned today): decision,
   when, who, SELL (red) / BUY (green) strikes and the evening result.
   Today's report glows (yellow ring + pulsing "Scanned today" dot);
   a report from an earlier day is tagged "Previous scan · date" and faded,
   with "Not scanned today · N days ago"; a tab never scanned says so.
   A box opens that exact report in Scan History (an empty box opens the
   scanner tab). Below a box, "Akhilesh scanned this tab at 1:21 pm" links to
   a teammate's scan of the same tab today. */
export function TodayScans({ className }) {
  const { tabs, state, people, member, setMember, viewer } = useScanBoard()
  const team = member === 'all'
  const person = people.find((p) => p.id === member)
  const whose = team ? "The team's" : person ? `${person.name}'s` : 'Your'
  const nobody = team ? 'No scan on this tab so far.' : person ? `${person.name} has not scanned this tab yet.` : 'You have not scanned this tab yet.'
  const get = (side, target) => tabs.find((t) => t.side === side && t.target === target)
  return (
    <Card className={cn('p-5 sm:p-6', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-semibold"><Radar className="size-5" />Today&apos;s scans</h3>
          <p className="mt-1 text-xs text-muted-foreground">{whose} latest report on each tab — it stays until the next scan.</p>
        </div>
        <PersonPicker people={people} value={member} onChange={setMember} showToday className="order-last w-full sm:order-none sm:w-auto sm:flex-1 sm:justify-end" />
        <Link to="/app/history" className="flex items-center gap-1 text-xs font-semibold hover:underline">Scan History<ArrowUpRight className="size-3.5" /></Link>
      </div>
      {state === 'loading' && !tabs.length ? <Skeleton className="mt-4 h-48 w-full rounded-xl" /> : (
        <div className="mt-4 space-y-4">
          {SIDES.map(([side, title]) => (
            <div key={side}>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {TARGETS.map(([target, label, slug]) => {
                  const t = get(side, target)
                  const to = t?.found && t.history_id ? `/app/history?id=${t.history_id}`
                    : `/app/scanner/options/${side}${slug === 'nifty' ? '' : `?t=${slug}`}`
                  const dec = t?.decision || ''
                  const none = !dec || dec.includes('NO TRADE')
                  const best = t?.best && t.probs ? t.probs[t.best] : null
                  const ago = t?.found ? daysAgo(t.run_at) : null
                  const old = ago != null && ago > 0
                  const fresh = ago === 0
                  return (
                    <div key={target} className="flex min-w-0 flex-col gap-1">
                    <Link to={to} className={cn('group min-w-0 flex-1 rounded-xl border p-3 transition-colors hover:bg-muted',
                      fresh ? 'border-primary/60 bg-primary-soft/40 shadow-[0_0_0_3px_hsl(var(--primary)/0.15)]'
                        : t?.found && !old ? 'border-border/70 bg-muted/40' : 'border-dashed border-border bg-muted/20')}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-muted-foreground">{target === 'STOCK' && t?.found ? t.label : label}</p>
                        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                      </div>
                      {old && <Badge variant="butter" className="mt-1 text-[10px] font-semibold">Previous scan · {shortDate(t.run_at)}</Badge>}
                      {fresh && (
                        <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-hero px-2 py-0.5 text-[10px] font-bold text-primary">
                          <span className="relative flex size-2">
                            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-75" />
                            <span className="relative inline-flex size-2 rounded-full bg-primary" />
                          </span>
                          Scanned today
                        </span>
                      )}
                      {!t?.found ? (
                        <>
                          <p className="mt-1 text-sm font-semibold text-muted-foreground">Not scanned yet</p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">{nobody}</p>
                        </>
                      ) : (
                        <div className={cn(old && 'opacity-60')}>
                          <p className={cn('mt-0.5 truncate text-base font-bold', none && 'text-muted-foreground')}>{dec || 'See report'}</p>
                          {!none && t.legs?.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {t.legs.slice(0, 4).map((l, i) => (
                                <span key={i} className={cn('rounded px-1 text-[10px] font-bold tabular-nums',
                                  String(l.action).toUpperCase() === 'SELL' ? 'bg-danger-soft text-danger' : 'bg-success-soft text-success')}>
                                  {String(l.action).toUpperCase()} {l.strike} {l.option_type}
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="text-[11px] text-muted-foreground">{when(t.run_at)}{t.run_by ? ` · ${t.run_by}` : ''}{best != null && !none ? ` · ${best}%` : ''}</span>
                            <Result x={t.result} decision={dec} runAt={t.run_at} />
                          </div>
                        </div>
                      )}
                      {old && <p className="mt-1.5 text-[11px] font-semibold text-foreground">Not scanned today · last scan {agoText(ago)}</p>}
                    </Link>
                    {(t?.others || []).slice(0, 3).map((o) => (
                      <Link key={o.id} to={`/app/history?id=${o.history_id}`}
                        className="flex items-center gap-1.5 truncate rounded-lg px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground">
                        <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                        <span className="truncate"><b className="font-semibold text-foreground">{o.id === viewer ? 'You' : o.name}</b> scanned this tab at {clock(o.run_at)}{o.decision ? ` · ${o.decision}` : ''}</span>
                        <ArrowUpRight className="size-3 shrink-0" />
                      </Link>
                    ))}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}

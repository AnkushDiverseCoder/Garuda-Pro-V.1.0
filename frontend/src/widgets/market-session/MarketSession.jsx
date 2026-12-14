import { cn } from '@/lib/utils'
import { Card, MoveChip } from '@/components/ui'
import { useMarketSession, useSessionInfo } from '@/hooks/useMarket'
import { DAY_END, DAY_MARKS, DAY_START, inr, istMinutes, nextMark, sign } from '@/lib/market'

/* Dark card: NSE session status + IST clock, the trading day on one timeline
   (scan windows marked), NIFTY today (or the last session when closed), gap at
   the open, the 15-minute opening range, next expiry and next trading day /
   holiday. Data: useMarketSession (clock) + useSessionInfo (server). */

const pctOf = (m) => Math.min(100, Math.max(0, ((m - DAY_START) / (DAY_END - DAY_START)) * 100))
const num = (v) => (v == null ? '—' : inr(v))
const dayName = (iso, opts = { weekday: 'short', day: '2-digit', month: 'short' }) =>
  iso ? new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', opts) : '—'

function Tile({ title, children, className }) {
  return (
    <div className={cn('min-w-0 rounded-2xl bg-white/5 p-3', className)}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-white/45">{title}</p>
      <div className="mt-1.5 space-y-1 text-sm">{children}</div>
    </div>
  )
}

function Timeline({ mins, live }) {
  const nx = nextMark(mins)
  return (
    <div className="mt-4">
      <div className="relative h-2.5 rounded-full bg-hero-muted">
        <div className="absolute inset-y-0 left-0 rounded-full bg-yellow-bar/40" style={{ width: `${pctOf(mins)}%` }} />
        {DAY_MARKS.filter((k) => k.window).map((k) => (
          <div key={k.at} title={k.name} className="absolute inset-y-0 rounded-full bg-primary/70"
            style={{ left: `${pctOf(k.at)}%`, width: `${pctOf(k.end) - pctOf(k.at)}%` }} />
        ))}
        {DAY_MARKS.filter((k) => !k.window).map((k) => (
          <div key={k.at} title={k.name} className="absolute -inset-y-0.5 w-px bg-white/40" style={{ left: `${pctOf(k.at)}%` }} />
        ))}
        {live && <div className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-hero bg-white shadow" style={{ left: `${pctOf(mins)}%` }} />}
      </div>
      <div className="relative mt-1 h-4 text-[10px] text-white/45">
        {DAY_MARKS.filter((k) => k.label).map((k, i, all) => (
          <span key={k.at} className={cn('absolute whitespace-nowrap', i === 0 ? '' : i === all.length - 1 ? '-translate-x-full' : '-translate-x-1/2')} style={{ left: `${pctOf(k.at)}%` }}>{k.label}</span>
        ))}
      </div>
      <p className="mt-1 text-xs text-white/60">
        {nx ? (nx.now ? <><b className="text-primary">{nx.name}</b> — ends in {nx.in}</> : <>Next: <b className="text-white">{nx.name}</b> in {nx.in}</>)
          : 'Trading day over'}
        <span className="block text-[11px] text-white/35">Yellow = scan windows 9:45–10:00 and 12:15–12:45 (second only after a stop loss) · white dot = now</span>
      </p>
    </div>
  )
}

function RangeBar({ low, high, value }) {
  if (low == null || high == null || value == null || high <= low) return null
  const p = Math.min(100, Math.max(0, ((value - low) / (high - low)) * 100))
  return (
    <div className="pt-1">
      <div className="relative h-1.5 rounded-full bg-white/10">
        <div className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" style={{ left: `${p}%` }} />
      </div>
      <div className="mt-0.5 flex justify-between text-[10px] text-white/40"><span>Low</span><span>{Math.round(p)}% of day's range</span><span>High</span></div>
    </div>
  )
}

const OR_TEXT = {
  above: { text: 'Broken above', value: 1 },
  below: { text: 'Broken below', value: -1 },
  inside: { text: 'Still inside', value: 0 },
}

export function MarketSession({ className }) {
  const { data: st } = useMarketSession()
  const { data: info, live: connected } = useSessionInfo()
  const time = st.now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false })
  const date = st.now.toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', day: '2-digit', month: 'short' })
  const live = st.state === 'open' || st.state === 'fno' || st.state === 'cas'
  const mins = istMinutes(st.now)
  const cal = info?.calendar
  const holidayToday = cal?.holiday_today
  const sessionDay = (live || st.state === 'pre') && !holidayToday
  const n = info?.nifty
  const last = info?.last_session
  const or = info?.opening_range
  const ex = info?.expiry
  const showLive = sessionDay && n

  return (
    <Card tone="dark" className={cn('relative isolate flex flex-col overflow-hidden p-6', className)}>
      <div aria-hidden className="absolute -right-16 -top-16 -z-10 size-56 animate-glow rounded-full bg-hero-glow/20 blur-3xl" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Market Session</h3>
          <p className="mt-1 text-xs text-white/50">IST · <b className="text-white">{time}</b> · {date}</p>
        </div>
        <span className={cn('flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold', live && !holidayToday ? 'bg-primary text-primary-foreground' : 'bg-hero-muted text-white/80')}>
          <span className={cn('size-1.5 rounded-full', live && !holidayToday ? 'animate-pulse bg-primary-foreground' : 'bg-white/50')} />
          {holidayToday ? 'Holiday' : st.label}
        </span>
      </div>

      <p className="mt-4 text-2xl font-semibold tracking-tight">{holidayToday ? `NSE closed — ${holidayToday}` : st.sub}</p>
      {sessionDay ? <Timeline mins={mins} live={live} /> : <p className="mt-1.5 text-[11px] text-white/40">Pre-open 9:00 · Cash 9:15–3:30 · F&amp;O to 3:40 IST</p>}

      <div className="mt-4 grid flex-1 grid-cols-2 gap-2.5">
        {showLive ? (
          <Tile title="NIFTY 50 today" className="col-span-2">
            <div className="flex flex-wrap items-center gap-2">
              <b className="text-lg tabular-nums">{num(n.ltp)}</b>
              <MoveChip value={n.ch}>{sign(n.ch)}{inr(n.ch)} ({sign(n.pct)}{n.pct.toFixed(2)}%)</MoveChip>
            </div>
            <p className="text-xs text-white/60 tabular-nums">Open {num(n.open)} · High {num(n.high)} · Low {num(n.low)} · Prev close {num(n.prev_close)}</p>
            <RangeBar low={n.low} high={n.high} value={n.ltp} />
          </Tile>
        ) : (
          <Tile title={last ? `Last session · ${dayName(last.date)}` : 'Last session'} className="col-span-2">
            {last ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <b className="text-lg tabular-nums">NIFTY {num(last.close)}</b>
                  <MoveChip value={last.ch}>{sign(last.ch)}{inr(last.ch)} ({sign(last.pct)}{last.pct.toFixed(2)}%)</MoveChip>
                </div>
                <p className="text-xs text-white/60 tabular-nums">Open {num(last.open)} · High {num(last.high)} · Low {num(last.low)} · Prev close {num(last.prev_close)}</p>
                <RangeBar low={last.low} high={last.high} value={last.close} />
              </>
            ) : <p className="text-xs text-white/50">{connected ? 'Reading…' : 'Connect Zerodha to see it.'}</p>}
          </Tile>
        )}

        <Tile title="Gap at open">
          {showLive && n.gap != null ? (
            <>
              <MoveChip value={n.gap}>{n.gap > 0 ? 'Gap up' : n.gap < 0 ? 'Gap down' : 'Flat open'} {sign(n.gap)}{inr(n.gap)}</MoveChip>
              <p className="text-xs text-white/50 tabular-nums">{sign(n.gap_pct)}{n.gap_pct.toFixed(2)}% vs prev close</p>
            </>
          ) : <p className="text-xs text-white/50">{sessionDay ? 'From 9:15' : 'Shown on a trading day'}</p>}
        </Tile>

        <Tile title="Opening range (15 min)">
          {showLive && or ? (
            or.forming ? (
              <><p className="tabular-nums">{num(or.low)} – {num(or.high)}</p><p className="text-xs text-white/50">Forming — fixed at 9:30</p></>
            ) : (
              <>
                <p className="tabular-nums">{num(or.low)} – {num(or.high)}</p>
                {or.status && <MoveChip value={OR_TEXT[or.status].value} arrow={or.status !== 'inside'}>{OR_TEXT[or.status].text}</MoveChip>}
              </>
            )
          ) : <p className="text-xs text-white/50">{sessionDay ? 'From 9:15' : 'Shown on a trading day'}</p>}
        </Tile>

        <Tile title="NIFTY expiry">
          {ex ? (
            ex.days === 0
              ? <><p className="font-semibold text-primary">Expiry today</p><p className="text-xs text-white/50">{dayName(ex.date)}</p></>
              : <><p className="font-semibold">{dayName(ex.date)}</p><p className="text-xs text-white/50">{ex.days === 1 ? '1 day left' : `${ex.days} days left`}</p></>
          ) : <p className="text-xs text-white/50">{connected ? 'Reading…' : 'Connect Zerodha'}</p>}
        </Tile>

        <Tile title="Next trading day">
          {cal?.next_trading ? (
            <>
              <p className="font-semibold">{dayName(cal.next_trading.date)}{cal.next_trading.sure ? '' : ' *'}</p>
              <p className="text-xs text-white/50">
                {cal.next_holiday ? <>Holiday: {cal.next_holiday.name}, {dayName(cal.next_holiday.date, { day: '2-digit', month: 'short' })} ({cal.next_holiday.days === 1 ? 'tomorrow' : `in ${cal.next_holiday.days} days`})</>
                  : cal.list_missing_for ? `${cal.list_missing_for} holiday list not added yet` : 'No holiday ahead in the list'}
              </p>
              {!cal.next_trading.sure && <p className="text-[10px] text-white/40">* {cal.list_missing_for} holiday list not added yet</p>}
            </>
          ) : <p className="text-xs text-white/50">—</p>}
        </Tile>
      </div>
    </Card>
  )
}

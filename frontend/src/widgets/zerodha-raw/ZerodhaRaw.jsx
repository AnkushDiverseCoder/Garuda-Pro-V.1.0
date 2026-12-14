import { useState } from 'react'
import { ChevronDown, Database } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { usePortfolio, rupees } from '@/hooks/usePortfolio'

const n = (v, d = 2) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d }))
const q = (v) => (v == null ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: 3 }))
const tone = (v) => (v > 0 ? 'text-success' : v < 0 ? 'text-danger' : '')
const shares = (h) => (h.quantity || 0) + (h.t1_quantity || 0) + (h.collateral_quantity || 0) + (h.mtf?.quantity || 0)

function Head({ children, note }) {
  return <div className="mb-1 mt-5 flex flex-wrap items-baseline gap-2 first:mt-0"><b>{children}</b>{note && <span className="text-xs text-muted-foreground">{note}</span>}</div>
}

function Box({ label, value, className }) {
  return <div className="rounded-2xl bg-muted/60 p-3"><p className="text-xs text-muted-foreground">{label}</p><p className={cn('text-lg font-bold tabular-nums', className)}>{value}</p></div>
}

/* "Exactly as Zerodha gives it" — Zerodha's own numbers, field by field, with
   no calculation of ours, so anyone can match them with Kite / Coin.
   Totals here are only Zerodha's own fields added up. */
export function ZerodhaRaw({ className }) {
  const { raw, state, asOf, broker } = usePortfolio()
  const [json, setJson] = useState(false)
  if (!raw) return state === 'loading' ? <Skeleton className={cn('h-96 w-full rounded-3xl', className)} /> : null
  const H = raw.holdings || [], M = raw.mf_holdings || [], P = raw.positions || [], S = raw.sips || []
  const A = raw.amfi_nav || {}
  const nav = (m) => A[m.tradingsymbol]?.nav ?? m.last_price
  const eq = raw.margins?.equity || {}, av = eq.available || {}, ut = eq.utilised || {}
  const value = H.reduce((s, h) => s + (h.last_price || 0) * shares(h), 0)
  const pnl = H.reduce((s, h) => s + (h.pnl || 0), 0)
  const day = H.reduce((s, h) => s + (h.day_change || 0) * shares(h), 0)
  const mfInv = M.reduce((s, m) => s + (m.average_price || 0) * (m.quantity || 0), 0)
  const mfVal = M.reduce((s, m) => s + (nav(m) || 0) * (m.quantity || 0), 0)
  const mfValZ = M.reduce((s, m) => s + (m.last_price || 0) * (m.quantity || 0), 0)
  const mfDayRows = M.filter((m) => A[m.tradingsymbol]?.day != null)
  const mfDay = mfDayRows.reduce((s, m) => s + A[m.tradingsymbol].day, 0)
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Database className="size-5" />Exactly as {broker} gives it</h3>
        <span className="text-xs text-muted-foreground">{broker}’s own figures, unchanged · {asOf}</span>
      </div>

      <Head note={`${broker === 'Zerodha' ? 'Kite' : broker} → Holdings (shares, ETFs, bonds)`}>Holdings</Head>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Box label="Invested" value={rupees(value - pnl, { d: 2 })} />
        <Box label="Current value" value={rupees(value, { d: 2 })} />
        <Box label="Total P&L" value={`${rupees(pnl, { d: 2 })} (${value - pnl ? ((pnl / (value - pnl)) * 100).toFixed(2) : '0.00'}%)`} className={tone(pnl)} />
        <Box label="Today’s P&L" value={`${rupees(day, { d: 2 })} (${value - day ? ((day / (value - day)) * 100).toFixed(2) : '0.00'}%)`} className={tone(day)} />
      </div>
      <Table>
        <THead><TR>
          {['Instrument', 'ISIN', 'Qty (free)', 'T1', 'Pledged', 'MTF', 'Total qty', 'Avg. cost', 'LTP', 'Prev close', 'Cur. value', 'P&L', 'Net chg.', 'Day chg.', 'Day chg. %'].map((h, i) => <TH key={h} className={cn(i > 1 && 'text-right')}>{h}</TH>)}
        </TR></THead>
        <TBody>
          {H.map((h) => {
            const t = shares(h), inv = (h.last_price || 0) * t - (h.pnl || 0)
            return (
              <TR key={h.tradingsymbol + h.exchange}>
                <TD><b>{h.tradingsymbol}</b><div className="text-[11px] text-muted-foreground">{h.exchange} · {h.product}</div></TD>
                <TD className="text-xs">{h.isin}</TD>
                <TD className="text-right tabular-nums">{q(h.quantity)}</TD>
                <TD className="text-right tabular-nums">{q(h.t1_quantity)}</TD>
                <TD className="text-right tabular-nums">{q(h.collateral_quantity)}</TD>
                <TD className="text-right tabular-nums">{q(h.mtf?.quantity || 0)}</TD>
                <TD className="text-right tabular-nums font-semibold">{q(t)}</TD>
                <TD className="text-right tabular-nums">{n(h.average_price)}</TD>
                <TD className="text-right tabular-nums">{n(h.last_price)}</TD>
                <TD className="text-right tabular-nums">{n(h.close_price)}</TD>
                <TD className="text-right tabular-nums">{n((h.last_price || 0) * t)}</TD>
                <TD className={cn('text-right tabular-nums', tone(h.pnl))}>{n(h.pnl)}</TD>
                <TD className={cn('text-right tabular-nums', tone(h.pnl))}>{inv ? `${((h.pnl / inv) * 100).toFixed(2)}%` : '—'}</TD>
                <TD className={cn('text-right tabular-nums', tone(h.day_change))}>{n(h.day_change)}</TD>
                <TD className={cn('text-right tabular-nums', tone(h.day_change_percentage))}>{n(h.day_change_percentage)}%</TD>
              </TR>
            )
          })}
        </TBody>
      </Table>
      {H.some((h) => h.mtf?.quantity) && (
        <p className="text-xs text-muted-foreground">MTF (bought with Zerodha’s funding): {H.filter((h) => h.mtf?.quantity).map((h) => `${h.tradingsymbol} ${h.mtf.quantity} @ ${n(h.mtf.average_price)}, value ${rupees(h.mtf.value)}, your margin ${rupees(h.mtf.initial_margin)}`).join(' · ')}</p>
      )}

      <Head note="Coin → Mutual funds. Zerodha sends units, average NAV and a NAV that can be a day or more old, so the value uses the official AMFI NAV of the last working day — the same NAV Coin uses (shown beside Zerodha’s).">Mutual funds</Head>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Box label="Invested" value={rupees(mfInv, { d: 2 })} />
        <Box label="Current value (latest NAV)" value={rupees(mfVal, { d: 2 })} />
        <Box label="Total P&L" value={`${rupees(mfVal - mfInv, { d: 2 })} (${mfInv ? (((mfVal - mfInv) / mfInv) * 100).toFixed(2) : '0.00'}%)`} className={tone(mfVal - mfInv)} />
        <Box label="Day’s P&L" value={mfDayRows.length ? `${rupees(mfDay, { d: 2 })} (${mfVal - mfDay ? ((mfDay / (mfVal - mfDay)) * 100).toFixed(2) : '0.00'}%)` : '—'} className={tone(mfDay)} />
      </div>
      {M.length ? (
        <Table>
          <THead><TR>{['Fund', 'Folio', 'ISIN', 'Units', 'Avg. NAV', 'NAV (Zerodha)', 'Latest NAV (AMFI)', 'NAV date', 'Prev. NAV', 'Invested', 'Cur. value', 'P&L', 'Day’s P&L'].map((h, i) => <TH key={h} className={cn(i > 2 && 'text-right')}>{h}</TH>)}</TR></THead>
          <TBody>
            {M.map((m) => (
              <TR key={m.tradingsymbol + m.folio}>
                <TD className="font-semibold">{m.fund}</TD><TD>{m.folio}</TD><TD className="text-xs">{m.tradingsymbol}</TD>
                <TD className="text-right tabular-nums">{q(m.quantity)}</TD><TD className="text-right tabular-nums">{n(m.average_price, 4)}</TD>
                <TD className="text-right tabular-nums">{n(m.last_price, 4)}</TD>
                <TD className="text-right tabular-nums font-semibold">{A[m.tradingsymbol] ? n(A[m.tradingsymbol].nav, 4) : '—'}</TD>
                <TD className="text-right">{A[m.tradingsymbol]?.date || m.last_price_date || '—'}</TD>
                <TD className="text-right tabular-nums">{A[m.tradingsymbol]?.prev != null ? n(A[m.tradingsymbol].prev, 4) : '—'}</TD>
                <TD className="text-right tabular-nums">{n(m.average_price * m.quantity)}</TD>
                <TD className="text-right tabular-nums">{n(nav(m) * m.quantity)}</TD>
                <TD className={cn('text-right tabular-nums', tone(nav(m) - m.average_price))}>{n((nav(m) - m.average_price) * m.quantity)}</TD>
                <TD className={cn('text-right tabular-nums', tone(A[m.tradingsymbol]?.day))}>{A[m.tradingsymbol]?.day != null ? n(A[m.tradingsymbol].day) : '—'}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : <p className="text-sm text-muted-foreground">No mutual funds.</p>}
      {M.length > 0 && Math.abs(mfValZ - mfVal) >= 1 && (
        <p className="text-xs text-muted-foreground">With Zerodha’s own (older) NAV the value would be {rupees(mfValZ, { d: 2 })}.</p>
      )}

      <Head note="Coin → SIPs, every SIP Zerodha returns, with its status">SIPs</Head>
      {S.length ? (
        <Table>
          <THead><TR>{['Fund', 'Status', 'Amount', 'Frequency', 'Next instalment', 'Paid'].map((h, i) => <TH key={h} className={cn(i > 1 && 'text-right')}>{h}</TH>)}</TR></THead>
          <TBody>
            {S.map((s, i) => (
              <TR key={s.sip_id || i}>
                <TD className="font-semibold">{s.fund || s.tradingsymbol}</TD><TD>{s.status}</TD>
                <TD className="text-right tabular-nums">{n(s.instalment_amount)}</TD><TD className="text-right">{s.frequency}</TD>
                <TD className="text-right">{String(s.next_instalment || '—').slice(0, 10)}</TD><TD className="text-right tabular-nums">{s.completed_instalments ?? '—'}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : <p className="text-sm text-muted-foreground">Zerodha returned no SIPs.</p>}

      <Head note={`${broker === 'Zerodha' ? 'Kite' : broker} → Funds`}>Funds</Head>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 min-[1800px]:grid-cols-7">
        <Box label="Opening balance" value={rupees(av.opening_balance, { d: 2 })} />
        <Box label="Live cash balance" value={rupees(av.live_balance ?? av.cash, { d: 2 })} />
        <Box label="Collateral (pledged)" value={rupees(av.collateral, { d: 2 })} />
        <Box label="Liquid collateral" value={rupees(ut.liquid_collateral, { d: 2 })} />
        <Box label="Equity collateral" value={rupees(ut.stock_collateral, { d: 2 })} />
        <Box label="Used margin" value={rupees(ut.debits, { d: 2 })} />
        <Box label="Available margin" value={rupees(eq.net, { d: 2 })} />
      </div>

      <Head note={`${broker === 'Zerodha' ? 'Kite' : broker} → Positions (net)`}>Positions</Head>
      {P.length ? (
        <Table>
          <THead><TR>{['Instrument', 'Product', 'Qty', 'Avg.', 'LTP', 'P&L', 'M2M'].map((h, i) => <TH key={h} className={cn(i > 1 && 'text-right')}>{h}</TH>)}</TR></THead>
          <TBody>
            {P.map((p) => (
              <TR key={p.tradingsymbol + p.product}>
                <TD><b>{p.tradingsymbol}</b><div className="text-[11px] text-muted-foreground">{p.exchange}</div></TD><TD>{p.product}</TD>
                <TD className="text-right tabular-nums">{q(p.quantity)}</TD><TD className="text-right tabular-nums">{n(p.average_price)}</TD>
                <TD className="text-right tabular-nums">{n(p.last_price)}</TD>
                <TD className={cn('text-right tabular-nums', tone(p.pnl))}>{n(p.pnl)}</TD><TD className={cn('text-right tabular-nums', tone(p.m2m))}>{n(p.m2m)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : <p className="text-sm text-muted-foreground">No positions.</p>}

      <button type="button" onClick={() => setJson((v) => !v)} className="no-print mt-5 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground">
        <ChevronDown className={cn('size-4 transition-transform', json && 'rotate-180')} />{json ? 'Hide' : 'Show'} {broker}’s full reply (every field)
      </button>
      {json && <pre className="no-print mt-2 max-h-96 overflow-auto rounded-2xl bg-muted/60 p-3 text-[11px] leading-relaxed">{JSON.stringify(raw, null, 2)}</pre>}
    </Card>
  )
}

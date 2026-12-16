import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft, Download, FileDown, Import, Plus, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext.jsx'
import { Alert, Button, SearchInput, Select, Skeleton, Tabs, TabsList, TabsTrigger } from '@/components/ui'
import { useJournal, useJournalReview, useJournalTeam, useScanPrefill } from '@/hooks/useJournal'
import { lastMonths, monthRange } from '@/lib/journal'
import { printElement } from '@/lib/pdf'
import { CloseTrade, DayGuard, JournalImport, JournalInsights, JournalMonthReport, JournalOverview, JournalRegister, JournalReview, JournalTeam, JournalTrades, RiskSettings, TradeForm } from '@/widgets'

/* Trade Journal (owner, 12 Dec 2026: all seven Pro additions, Admin team
   view, 2% risk, F&O + equity + swing). URL: ?m=YYYY-MM|all &tab= &user= &scan=
   &k=scan|own — scan trades and my own trades kept apart (owner, 14 Dec 2026). */
export default function TradeJournal() {
  const { user } = useAuth()
  const admin = user?.role === 'admin'
  const [params, setParams] = useSearchParams()
  const months = useMemo(() => lastMonths(12), [])
  const m = params.get('m') || months[0].value
  const tab = params.get('tab') || 'overview'
  const member = admin ? params.get('user') || '' : ''
  const scanId = params.get('scan') || ''
  const kind = ['scan', 'own'].includes(params.get('k')) ? params.get('k') : ''
  const setP = (patch) => setParams((p) => { const n = new URLSearchParams(p); Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k))); return n }, { replace: true })

  const [status, setStatus] = useState('')
  const [style, setStyle] = useState('')
  const [q, setQ] = useState('')
  const range = m === 'all' ? { start: '', end: '' } : monthRange(m)
  const kq = kind ? { kind } : {}
  const query = { ...range, status, style, q, ...kq, ...(member ? { user: member } : {}) }
  const j = useJournal(query)
  const all = useJournal({ ...range, ...kq, ...(member ? { user: member } : {}) })   // stats ignore the list filters
  const team = useJournalTeam(range, admin && tab === 'team')
  const pre = useScanPrefill(scanId)
  const week = params.get('w') || ''
  const rev = useJournalReview(week, member, tab === 'review')

  const [form, setForm] = useState(null)        // { initial, scan }
  const [closing, setClosing] = useState(null)
  const [importOpen, setImportOpen] = useState(false)
  const [riskOpen, setRiskOpen] = useState(false)
  const [focus, setFocus] = useState(null)
  const report = useRef(null)
  const period = m === 'all' ? 'All time' : months.find((x) => x.value === m)?.label || m

  useEffect(() => { if (pre.prefill) setForm({ initial: pre.prefill, scan: pre.scan }) }, [pre.prefill, pre.scan])
  const reloadAll = () => { all.reload({ quiet: true }); j.reload({ quiet: true }) }
  const wrap = (fn) => async (...a) => { const e = await fn(...a); if (!e) all.reload({ quiet: true }); return e }
  const save = wrap((t) => j.save(t, form?.initial?.id))
  const readOnly = !j.own

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-80">
          {member && <Button size="sm" variant="ghost" className="-ml-3 mb-1" onClick={() => setP({ user: '', tab: 'team' })}><ArrowLeft />Back to team</Button>}
          <h1 className="text-2xl font-semibold tracking-tight">Trade Journal{member && j.userName ? ` — ${j.userName}` : ''}</h1>
          <p className="text-sm text-muted-foreground">{readOnly ? 'Read-only view of this member’s journal.' : 'Every trade, its risk, its result and your discipline — the honest record that makes you better.'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={m} onChange={(e) => setP({ m: e.target.value === months[0].value ? '' : e.target.value })} aria-label="Period" className="w-44">
            {months.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            <option value="all">All time</option>
          </Select>
          <Select value={kind} onChange={(e) => setP({ k: e.target.value })} aria-label="Which trades" className="w-48">
            <option value="">Scan + my own trades</option>
            <option value="scan">Scan trades only</option>
            <option value="own">My own trades only</option>
          </Select>
          {!readOnly && <Button size="sm" variant="outline" onClick={() => setRiskOpen(true)}><ShieldCheck />Risk {all.meta?.settings?.risk_pct ?? 2}%</Button>}
          {!readOnly && <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}><Import />Import</Button>}
          <Button size="sm" variant="outline" onClick={() => all.excel()}><Download />Excel</Button>
          <Button size="sm" variant="outline" disabled={!all.stats} onClick={() => printElement(`Trade Journal — ${all.userName || 'Me'} — ${period}`, report.current)}><FileDown />Monthly PDF</Button>
          {!readOnly && <Button size="sm" variant="ink" onClick={() => setForm({ initial: null })}><Plus />Add trade</Button>}
        </div>
      </div>

      {pre.error && scanId && <Alert tone="danger" title={pre.error} />}
      {all.error && <Alert tone="danger" title={all.error} />}
      {!all.meta?.settings?.capital && !readOnly && all.state === 'ok' && (
        <Alert tone="warning" icon={<ShieldCheck />} title="Set your trading capital">
          So every trade can be checked against your {all.meta?.settings?.risk_pct ?? 2}% risk limit. <button type="button" className="font-semibold underline" onClick={() => setRiskOpen(true)}>Open Risk settings</button>
        </Alert>
      )}

      {!readOnly && <DayGuard today={all.today} onSetRules={() => setRiskOpen(true)} />}

      <Tabs value={tab} onValueChange={(v) => setP({ tab: v === 'overview' ? '' : v })}>
        <TabsList aria-label="Journal sections">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="trades">Trades{all.stats ? ` (${all.stats.total_trades})` : ''}</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
          <TabsTrigger value="review">Review</TabsTrigger>
          {admin && !member && <TabsTrigger value="team">Team</TabsTrigger>}
        </TabsList>
      </Tabs>

      {all.state === 'loading' && !all.stats && <Skeleton className="h-[420px] w-full rounded-2xl" />}
      {tab === 'overview' && all.stats && <JournalOverview stats={all.stats} period={kind ? `${period} · ${kind === 'scan' ? 'scan trades' : 'my own trades'}` : period} name={member ? all.userName : ''} compare={!kind} />}
      {tab === 'insights' && all.stats && <JournalInsights stats={all.stats} onOpenTrade={(id) => { setFocus(id); setP({ tab: 'trades' }) }} />}
      {tab === 'review' && (
        <>
          {rev.error && <Alert tone="danger" title={rev.error} />}
          <JournalReview data={rev.data} state={rev.state} feelings={all.meta?.emotions || []} readOnly={readOnly}
            onWeek={(d) => setP({ w: d })} onSaveNote={rev.saveNote} onSaveReview={rev.saveReview} />
        </>
      )}
      {tab === 'trades' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput wrapperClassName="w-full sm:w-72" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search symbol, strategy, notes…" aria-label="Search trades" />
            <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className="w-36">
              <option value="">All trades</option><option value="Open">Open only</option><option value="Closed">Closed only</option>
            </Select>
            <Select value={style} onChange={(e) => setStyle(e.target.value)} aria-label="Style" className="w-36">
              <option value="">Every style</option>{(all.meta?.styles || []).map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
          <JournalTrades key={focus || 'list'} trades={j.trades} readOnly={readOnly} focusId={focus}
            onEdit={(t) => setForm({ initial: t, scan: t.scan && !t.scan.missing ? t.scan : null })}
            onClose={(t) => setClosing(t)}
            onMeasure={(t) => j.measure(t.id)}
            onDelete={async (t) => { if (window.confirm(`Delete trade #${t.id} (${t.underlying})? This cannot be undone.`)) { await j.remove(t.id); all.reload({ quiet: true }) } }} />
        </div>
      )}
      {tab === 'team' && admin && (
        team.state === 'loading' && !team.total ? <Skeleton className="h-[320px] w-full rounded-2xl" />
          : <JournalTeam members={team.members} total={team.total} period={period} onOpen={(x) => setP({ user: x.id, tab: '' })} />
      )}

      <TradeForm open={!!form} onOpenChange={(o) => { if (!o) { setForm(null); if (scanId) setP({ scan: '' }) } }}
        initial={form?.initial} scan={form?.scan} meta={all.meta} onSave={save} today={all.today}
        title={form?.scan && !form?.initial?.id ? 'Log this trade from the scan' : undefined} />
      <CloseTrade trade={closing} open={!!closing} onOpenChange={(o) => !o && setClosing(null)} onConfirm={wrap((b) => j.close(closing.id, b))} />
      <JournalImport open={importOpen} onOpenChange={setImportOpen} onApply={async (rows, s) => { const r = await j.applyImport(rows, s); reloadAll(); return r }} />
      <RiskSettings open={riskOpen} onOpenChange={setRiskOpen} settings={all.meta?.settings} onSave={wrap(j.saveSettings)} />

      {/* the monthly PDF: the one-page report, then the trade register, rendered off screen */}
      {all.stats && (
        <div aria-hidden className="pointer-events-none fixed left-[-10000px] top-0 w-[1000px]">
          <div ref={report} className="space-y-4">
            <JournalMonthReport stats={all.stats} period={kind ? `${period} · ${kind === 'scan' ? 'scan trades' : 'my own trades'}` : period}
              name={all.userName} month={m === 'all' ? '' : m} lessons={all.lessons} />
            <div style={{ breakBefore: 'page' }}><JournalRegister trades={all.trades} /></div>
          </div>
        </div>
      )}
    </div>
  )
}

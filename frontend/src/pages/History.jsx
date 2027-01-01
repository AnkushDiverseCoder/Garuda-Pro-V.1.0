import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, BarChart3 } from 'lucide-react'
import { Alert, Button, Skeleton } from '@/components/ui'
import { useAuth } from '@/auth/AuthContext.jsx'
import { downloadPdf } from '@/lib/pdf'
import { useHistoryItem, useHistoryList } from '@/hooks/useHistory'
import { HistoryList, OptionReport, ReportChartCheck, ScanReport } from '@/widgets'

/* Scan History (owner, 11 Dec 2026): every team member's saved scans, open
   any report in the Pro layout, PDF for everyone, delete for the Admin only.
   ?m=YYYY-MM picks the month; ?id= opens one report (&print=1 → its PDF). */
const thisMonth = () => new Date().toISOString().slice(0, 7)

function SavedReport({ id, print, onBack }) {
  const { data, state, error } = useHistoryItem(id)
  const isOption = !!(data?.meta?.card || data?.meta?.chart || data?.meta?.side)
  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <Button variant="outline" size="sm" onClick={onBack}><ArrowLeft />Back to Scan History</Button>
      {state === 'loading' && <Skeleton className="h-96 w-full rounded-2xl" />}
      {(state === 'error' || state === 'offline') && <Alert tone="danger" title={error} />}
      {data && isOption && !print && <ReportChartCheck result={{ ...data, ...data.meta }} />}
      {data && isOption && <OptionReport autoPrint={print} result={{ ...data, ...data.meta, label: data.title, run_at: data.created_at, run_by_name: data.user_name }} />}
      {data && !isOption && <ScanReport title={`${data.scan_name} — ${data.title}`} markdown={data.report_md} note={`${data.date} · ${data.time} · ${data.user_name}`} />}
    </div>
  )
}

export default function History() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const month = params.has('m') ? params.get('m') : thisMonth()
  const id = params.get('id')
  const list = useHistoryList(month)
  const set = (next) => setParams(Object.fromEntries(Object.entries({ m: month, ...next }).filter(([k, v]) => v != null && (v !== '' || k === 'm'))), { replace: false })

  if (id) return <SavedReport id={id} print={params.get('print') === '1'} onBack={() => set({ id: null, print: null })} />

  const pdf = async (r) => {
    if ((r.meta || {}).side) return set({ id: r.id, print: '1' })      // designed layout → its own PDF
    const full = await list.fetchItem(r.id)
    if (full?.report_md) downloadPdf(`${full.scan_name} — ${full.title}`, full.report_md)
  }

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
       <div>
        <h1 className="text-2xl font-semibold tracking-tight">Scan History</h1>
        <p className="text-sm text-muted-foreground">Every scan the team has run — open any report, or download its PDF. Download PDF saves the whole list you see.{user?.role === 'admin' ? ' As Admin you can also delete reports.' : ''}</p>
       </div>
        {user?.role === 'admin' && <Button asChild variant="ink" size="sm"><Link to="/app/history/analysis"><BarChart3 />Scan Analysis — month / date range</Link></Button>}
      </div>
      <HistoryList
        items={list.items} months={list.months} members={list.members} state={list.state} error={list.error}
        month={month} onMonth={(m) => setParams(m ? { m } : { m: '' })}
        onOpen={(r) => set({ id: r.id })} onPdf={pdf}
        canDelete={user?.role === 'admin'} onDelete={list.remove} />
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Alert, Button } from '@/components/ui'
import { useAuth } from '@/auth/AuthContext.jsx'
import { pdfFileName, printElement, shortDay } from '@/lib/pdf'
import { useHistoryList, useScanAnalysis } from '@/hooks/useHistory'
import { OptionReport, PackCover, ResultsReport, ScanAnalysis as Analysis } from '@/widgets'

/* Admin Scan Analysis (owner, 11 Dec 2026, Part B): month or custom range,
   filters, then every report in ONE designed PDF (cover + index + each
   report on its own pages) or an Excel ledger for the hit-ratio work. */
export default function ScanAnalysis() {
  const { user } = useAuth()
  const people = useHistoryList('').people
  const a = useScanAnalysis()
  const [pack, setPack] = useState(null)        // { full } | { results } while a PDF is being prepared
  const ref = useRef(null)

  useEffect(() => {
    if (!pack || !ref.current) return
    const t = setTimeout(() => {
      printElement(`${pack.results ? 'Scan results' : 'Scan reports'} ${a.data?.start} to ${a.data?.end}`, ref.current,
        pdfFileName(pack.results ? 'Scan Results' : 'Scan Reports', a.data?.start ? `${shortDay(a.data.start)}-${shortDay(a.data.end)}` : ''))
      setPack(null)
    }, 600)
    return () => clearTimeout(t)
  }, [pack, a.data])

  if (user?.role !== 'admin') return <Alert tone="info" title="Scan Analysis is for the Admin only." />

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Scan Analysis</h1>
          <p className="text-sm text-muted-foreground">Pick a month or any dates, then download every option scan in it — all reports in one PDF, or an Excel ledger with one row per scan.</p>
        </div>
        <Button asChild variant="outline" size="sm"><Link to="/app/history"><ArrowLeft />Scan History</Link></Button>
      </div>
      <Analysis people={people} onSearch={a.search} items={a.items} summary={a.summary} state={a.state} error={a.error}
        onPdf={({ full }) => setPack({ full })} onExcel={a.excel} pdfBusy={!!pack}
        onResultsPdf={() => setPack({ results: true })} onCheck={a.check} job={a.job} />

      {pack && (
        <div aria-hidden className="pointer-events-none fixed left-[-10000px] top-0 w-[1100px]">
          {pack.results ? <div ref={ref}><ResultsReport query={a.query} summary={a.summary} items={a.items} people={people} /></div> : <div ref={ref} className="space-y-6">
            <PackCover query={a.query} summary={a.summary} items={a.items} people={people} />
            {a.items.map((r) => (
              <div key={r.id} className="break-before-page">
                <OptionReport showAnalysis={pack.full}
                  result={{ ...r, ...r.meta, label: r.title, run_at: r.created_at, run_by_name: r.user_name }} />
              </div>
            ))}
          </div>}
        </div>
      )}
    </div>
  )
}

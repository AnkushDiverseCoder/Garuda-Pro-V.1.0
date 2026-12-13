import { useSearchParams } from 'react-router-dom'
import { Alert } from '@/components/ui'
import { useQualityList } from '@/hooks/useQualityList'
import { AnalysisSteps, QualityList } from '@/widgets'

/* Analysis → My Analysis (owner, 13 Dec 2026). Layout only.
   Part 1: NIFTY 500 → 6 company checks → Investable / Watchlist / Avoid.
   Part 2: chart entry scan on the Investable list — after the owner's rules.
   ?g=investable|watch|avoid|all opens that group. */
const CHECKS = [
  ['Sales & profit growing', 'Rising in most of the last 5 years, and higher than 5 years ago'],
  ['Debt to equity below 0.5', 'Not used for banks and finance companies'],
  ['ROE above 15%', 'It earns well on the money it uses'],
  ['Promoter holding above 50%', 'And not falling; not used when there is no promoter group'],
  ['Cash from operations positive', 'Latest year and last 12 months — the profit is real cash'],
  ['Market cap above ₹5,000 Cr', 'Not a penny or operator stock'],
]

export default function MyAnalysis() {
  const [params, setParams] = useSearchParams()
  const grade = params.get('g') || 'investable'
  const pick = (g) => {
    setParams({ g }, { replace: true })
    document.getElementById('part1-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const { state, error } = useQualityList()

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My Analysis</h1>
        <p className="text-sm text-muted-foreground">Two steps: first keep only good companies (Part 1), then let the chart say when to buy (Part 2).</p>
      </div>
      {(state === 'error' || state === 'offline') && error && <Alert tone="danger" title={error} />}
      <AnalysisSteps onPick={pick} />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3 min-[1800px]:grid-cols-6">
        {CHECKS.map(([t, s], i) => (
          <div key={t} className="rounded-2xl bg-muted/60 p-3">
            <p className="text-sm font-semibold"><span className="mr-1.5 inline-flex size-5 items-center justify-center rounded-full bg-foreground text-[11px] text-background">{i + 1}</span>{t}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{s}</p>
          </div>
        ))}
      </div>

      <div id="part1-list" className="scroll-mt-20">
        <QualityList grade={grade} onGrade={(g) => setParams({ g }, { replace: true })} />
      </div>
      <p className="text-xs text-muted-foreground">
        The list is NIFTY 500 from NSE. Company figures come from TradingView’s free stock screener and promoter holding from NSE’s shareholding list.
        Promoter pledge is not in any free list at the moment — check it on screener.in (link inside each stock) before you buy.
        A missing figure counts as “not passed”. PE more than 2× the industry’s middle PE is marked “Costly now”.
      </p>
    </div>
  )
}

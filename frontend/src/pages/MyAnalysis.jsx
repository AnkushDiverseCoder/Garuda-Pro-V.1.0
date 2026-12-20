import { useSearchParams } from 'react-router-dom'
import { TriangleAlert } from 'lucide-react'
import { Alert } from '@/components/ui'
import { PartSection } from '@/components/common'
import { useQualityList } from '@/hooks/useQualityList'
import { AnalysisSteps, EarlyReversal, EntryScan, EntryScore, FamilyAgrees, MyStocks, Part2Choice, QualityChanges, QualityList } from '@/widgets'

/* Analysis → My Analysis (owner, 13 Dec 2026). Layout only.
   Part 1: NIFTY 500 → 6 company checks → Strong company / Watchlist / Avoid,
   what changed, my stars, Excel + TradingView list.
   Part 2: the owner's H_M entry scan on the Strong list — ON TRIAL (13 Dec 2026);
   remove = delete the <EntryScan /> line (see backend/entry_scan.py).
   Part 2 offers a choice of scan (owner, 20 Dec 2026): ① Trend Pullback (the entry scan above),
   ② Early Reversal (backend/reversal_scan.py), ③ Family Agrees (backend/family_scan.py). ?p2=trend|reversal|family;
   the last choice is remembered on this device.
   Part 3: My Stocks — what I bought, with the next step after each close (18 Dec 2026).
   ?g=investable|watch|avoid|stars|all opens that group. */
const CHECKS = [
  ['Sales & profit growing', 'Rising in most of the last 5 years, and higher than 5 years ago'],
  ['Debt to equity below 0.5', 'Banks & finance: return on assets above 1% instead'],
  ['ROE above 15%', 'It earns well on the money it uses (banks & finance: above 12%)'],
  ['Promoter holding above 50%', 'And not falling; not used when there is no promoter group'],
  ['Cash from operations positive', 'Latest year and last 12 months — the profit is real cash'],
  ['Market cap above ₹5,000 Cr', 'Not a penny or operator stock'],
]

const P2KEY = 'garuda:part2-choice'
const P2 = ['trend', 'reversal', 'family']

export default function MyAnalysis() {
  const [params, setParams] = useSearchParams()
  const grade = params.get('g') || 'investable'
  const p2 = P2.includes(params.get('p2')) ? params.get('p2') : (() => { try { return P2.includes(localStorage.getItem(P2KEY)) ? localStorage.getItem(P2KEY) : 'trend' } catch { return 'trend' } })()
  const pickP2 = (v) => {
    try { localStorage.setItem(P2KEY, v) } catch { /* private mode */ }
    const next = new URLSearchParams(params); next.set('p2', v); setParams(next, { replace: true })
  }
  const pick = (g) => {
    setParams({ g, p2 }, { replace: true })
    document.getElementById('part1-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const { state, error } = useQualityList()

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My Analysis</h1>
        <p className="text-sm text-muted-foreground">Three steps: keep only good companies (Part 1), let the chart say when to buy (Part 2), then follow one next step for each stock you bought (Part 3).</p>
      </div>
      {(state === 'error' || state === 'offline') && error && <Alert tone="danger" title={error} />}
      {/* owner, 13 Dec 2026: must stay highlighted for everyone who uses this list */}
      <Alert tone="warning" icon={<TriangleAlert />} title="Important — please read before you invest using this list" className="border-2 p-4 text-[15px] [&>svg]:size-5">
        <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-foreground/85">
          <li>The Part 1 list is based <b>purely on company fundamentals</b> — the 6 checks below. It tells you which businesses are financially strong; it does <b>not</b> tell you when to buy them.</li>
          <li>Investing on the strength of this filter alone is suitable <b>only for a holding period of 5 years or more</b>, where the quality of the business matters more than short-term price moves.</li>
          <li>For <b>swing trades or shorter-term investments</b>, treat this list only as a starting point. Carry out a thorough technical analysis, and enter only with a <b>pre-defined stop loss and target</b> — follow your rules with discipline.</li>
          <li>Company figures are taken from public sources and can be delayed or incomplete. Verify the key numbers, including promoter pledge, before you invest.</li>
        </ul>
      </Alert>
      <AnalysisSteps onPick={pick} />

      <PartSection n={1} tone="blue" title="What to buy" sub="keep only financially strong companies — the 6 checks">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3 min-[1800px]:grid-cols-6">
        {CHECKS.map(([t, s], i) => (
          <div key={t} className="rounded-2xl bg-card p-3">
            <p className="text-sm font-semibold"><span className="mr-1.5 inline-flex size-5 items-center justify-center rounded-full bg-foreground text-[11px] text-background">{i + 1}</span>{t}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{s}</p>
          </div>
        ))}
      </div>

      <QualityChanges />

      <div id="part1-list" className="scroll-mt-20">
        <QualityList grade={grade} onGrade={(g) => setParams({ g, p2 }, { replace: true })} />
      </div>
      </PartSection>
      <PartSection n={2} id="part2" tone="violet" title="When to buy" sub="pick a scan — it runs on the Strong list or your stars">
        <Part2Choice value={p2} onChange={pickP2} />
        {p2 === 'reversal' ? <><EarlyReversal /><EntryScore kind="reversal" /></>
          : p2 === 'family' ? <><FamilyAgrees /><EntryScore kind="family" /></>
          : <><EntryScan /><EntryScore /></>}
      </PartSection>
      <PartSection n={3} id="part3" tone="amber" title="My stocks" sub="one clear next step for every stock you bought">
        <MyStocks />
      </PartSection>
      <p className="text-xs text-muted-foreground">
        The list is NIFTY 500 from NSE, or (IPOs) every listed mainboard IPO from NSE’s public IPO list. Company figures come from TradingView’s free stock screener and promoter holding from NSE’s shareholding list.
        Promoter pledge is not in any free list at the moment — check it on screener.in (link inside each stock) before you buy.
        A missing figure counts as “not passed”. Price tag (not part of the grade): rough fair value = earnings per share × the industry’s middle PE;
        price 20% or more below it = Discount, 50% or more above it = Expensive, in between = Fair price. It compares with companies of every size in the industry, so treat it as a rough guide only.
      </p>
    </div>
  )
}

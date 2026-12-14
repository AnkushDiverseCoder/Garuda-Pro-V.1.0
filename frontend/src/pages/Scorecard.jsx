import { ScanScorecard } from '@/widgets'

/* Scan Scorecard (owner, 14 Dec 2026) — layout only. */
export default function Scorecard() {
  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Scan Scorecard</h1>
        <p className="text-sm text-muted-foreground">Which scan, which time and which call has really worked — from the results checked every evening on real prices.</p>
      </div>
      <ScanScorecard />
    </div>
  )
}

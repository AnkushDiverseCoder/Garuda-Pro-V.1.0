import { OptionScanPage } from '@/templates/OptionScanPage.jsx'

/* Scanner → Options Buying (Intraday). Owner, 11 Dec 2026: every tab runs the
   owner's "Nifty50 Intraday Option Buying" prompt word for word; only the
   index / stock name changes. */
export default function OptionsBuying() {
  return (
    <OptionScanPage side="buying" title="Options Buying (Intraday)"
      intro="Call Buy, Put Buy or Long Straddle — or No Trade — from live Zerodha data, for Nifty50, BankNifty, Sensex or one F&O stock." />
  )
}

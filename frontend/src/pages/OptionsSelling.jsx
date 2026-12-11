import { OptionScanPage } from '@/templates/OptionScanPage.jsx'

/* Scanner → Options Selling (Intraday). Owner, 11 Dec 2026: the buying prompt
   mirrored for selling, and every sell carries a protective buy. */
export default function OptionsSelling() {
  return (
    <OptionScanPage side="selling" title="Options Selling (Intraday)"
      intro="Call Sell, Put Sell or Short Straddle — or No Trade — from live Zerodha data, for Nifty50, BankNifty, Sensex or one F&O stock."
      notice={{ title: 'Every sell comes with a protective buy — never naked.', text: 'Call Sell = Bear Call Spread · Put Sell = Bull Put Spread · Short Straddle = Iron Fly. The loss is capped and the margin is lower.' }} />
  )
}

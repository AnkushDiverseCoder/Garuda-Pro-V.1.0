import { useState } from 'react'
import { Check, ClipboardList, Download } from 'lucide-react'
import { cn } from '@/lib/utils'
import { tvList, tvSections } from '@/lib/tradingview'
import { Button } from '@/components/ui'

async function toClipboard(text) {
  try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true } } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea')
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'
    document.body.appendChild(ta); ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch { return false }
}

function saveTxt(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${(name || 'watchlist').replace(/[^A-Za-z0-9 _-]/g, '').trim() || 'watchlist'}.txt`
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/* Turn the list on screen into a TradingView watchlist: Copy (NSE:A,NSE:B…)
   or a .txt for "Import list…". Unmappable names are left out and counted.
     names     ['TCS', 'INFY', …]          or
     sections  [['Triggered', [...]], ['Forming', [...]]]                     */
export function TvWatchlist({ names, sections, file = 'Garuda watchlist', label, small = false, className }) {
  const [said, setSaid] = useState('')
  const r = sections ? tvSections(sections) : tvList(names)
  const count = sections ? r.total : r.symbols.length
  if (!count) return null
  const say = (m) => { setSaid(m); setTimeout(() => setSaid(''), 2600) }
  const size = small ? 'sm' : 'default'

  return (
    <span className={cn('inline-flex flex-wrap items-center gap-2', className)}>
      <Button size={size} variant="soft" title={`Copy ${count} symbols — paste into a TradingView watchlist`}
        onClick={async () => say(await toClipboard(r.text) ? `${count} symbols copied` : 'The browser would not let me copy — use the .txt instead')}>
        {said.includes('copied') ? <Check /> : <ClipboardList />}{label || `TradingView list (${count})`}
      </Button>
      <Button size={size} variant="outline" title="Download a .txt for TradingView: watchlist menu → Import list…"
        onClick={() => { saveTxt(r.text, file); say('Saved — in TradingView: watchlist menu → Import list…') }}>
        <Download />.txt
      </Button>
      {said && <span className="text-xs text-muted-foreground" role="status">{said}</span>}
      {!said && r.dropped > 0 && (
        <span className="text-xs text-muted-foreground" title="These have no verified TradingView symbol, so they are left out rather than guessed at.">
          {r.dropped} left out
        </span>
      )}
    </span>
  )
}

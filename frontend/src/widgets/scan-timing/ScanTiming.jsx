import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { Alert } from '@/components/ui'

/* The owner's intraday routine (4 Dec 2026): first scan 9:45–10:00; a second
   only after a stop loss, 12:15–12:45; at most 2 trades; no entry after 14:30.
   A gentle hint — it never blocks a scan. */
function istNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date()).map((x) => [x.type, x.value]))
  return { day: p.weekday, mins: Number(p.hour) * 60 + Number(p.minute) }
}
const at = (h, m) => h * 60 + m

function hint({ day, mins }) {
  if (day === 'Sat' || day === 'Sun' || mins < at(9, 15) || mins >= at(15, 40))
    return ['info', 'Market closed', 'A scan now reads the last traded prices — fine for study, not for a fresh entry.']
  if (mins < at(9, 45)) return ['warning', 'Early — the first scan is at 9:45', 'Entries before 9:30 won 2 of 6 in the November review.']
  if (mins < at(10, 0)) return ['info', 'First-scan window (9:45–10:00)', '']
  if (mins < at(12, 15)) return ['info', 'Between the scan windows', 'A second scan only after a stop loss — from 12:15, at least 15 minutes after the stop.']
  if (mins < at(12, 45)) return ['info', 'Second-scan window (12:15–12:45)', 'Only after a stop loss, at least 15 minutes after it.']
  if (mins < at(14, 30)) return ['warning', 'Outside the scan windows', 'No second scan after 13:15 in the routine; no new entry after 14:30.']
  return ['warning', 'After the last entry time (14:30)', 'No new trade today.']
}

export function ScanTiming({ className }) {
  const [now, setNow] = useState(istNow)
  useEffect(() => { const id = setInterval(() => setNow(istNow()), 30_000); return () => clearInterval(id) }, [])
  const [tone, title, text] = hint(now)
  return (
    <Alert tone={tone} icon={<Clock />} title={title} className={className}>
      {text}{text ? ' ' : ''}Routine: first scan 9:45–10:00 · second only after a stop loss, 12:15–12:45 · at most 2 trades a day · no entry after 14:30.
    </Alert>
  )
}

import { Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui'

/* Marks anything still running on sample data — remove once a hook goes live. */
export function DummyBadge({ show = true, label = 'Dummy data — design preview', className }) {
  if (!show) return null
  return <Badge variant="butter" className={className}><Sparkles />{label}</Badge>
}

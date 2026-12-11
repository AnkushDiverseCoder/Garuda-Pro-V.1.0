import { Construction } from 'lucide-react'
import { Card, IconTile } from '@/components/ui'

/* Every tab except Overview — moved over later, as the owner instructs. */
export default function Placeholder({ title }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <IconTile tone="orange"><Construction /></IconTile>
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        This section has not been moved over yet. It will be rebuilt here step by step, exactly as the owner decides.
      </p>
    </Card>
  )
}

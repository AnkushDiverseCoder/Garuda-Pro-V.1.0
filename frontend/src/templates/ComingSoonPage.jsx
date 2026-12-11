import { Construction } from 'lucide-react'
import { Card, IconTile } from '@/components/ui'

/* Shared template for every section not moved over yet — one config (title)
   per route, same look everywhere. */
export function ComingSoonPage({ title, text = 'This section has not been moved over yet. It will be rebuilt here step by step, exactly as the owner decides.' }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <IconTile tone="ink"><Construction /></IconTile>
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        {text}
      </p>
    </Card>
  )
}

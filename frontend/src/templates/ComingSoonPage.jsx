import { Construction } from 'lucide-react'
import { Badge, Card, IconTile } from '@/components/ui'

/* Shared template for every page not moved over yet — one config per route
   (title, section, the old menu's note), same look everywhere. */
export function ComingSoonPage({ title, section, text }) {
  return (
    <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <IconTile tone="ink"><Construction /></IconTile>
      {section && section !== title && <Badge variant="sand">{section}</Badge>}
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      {text && <p className="max-w-lg text-sm text-muted-foreground">{text}</p>}
      <p className="max-w-lg text-xs text-muted-foreground">
        Not moved over yet. It will be rebuilt here in its own cycle, exactly as the owner decides.
      </p>
    </Card>
  )
}

import { ArrowUpRight, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button, Card } from '@/components/ui'
import { useQuoteOfTheDay } from '@/hooks/useMarket'

/* Daily motivation line + artwork. `stacked` puts the art on top (narrow columns). */
export function Motivation({ stackedClassName = '', className }) {
  const { data: q } = useQuoteOfTheDay()
  return (
    <Card className={cn('flex flex-col overflow-hidden sm:flex-row', stackedClassName, className)}>
      <div className="flex shrink-0 items-center justify-center bg-[#f3e7d3] sm:w-72 min-[1800px]:w-auto">
        <img src="/motivation-band.webp" alt="CAN'T becomes CAN" className="h-36 w-auto max-w-full object-contain" />
      </div>
      <div className="flex flex-1 flex-col justify-center p-6">
        <Badge variant="sand" shape="tag" className="self-start"><Sparkles />Today's motivation</Badge>
        <p className="mt-3 text-lg font-semibold leading-snug">{q.text}</p>
        <div className="mt-4 flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>A new line every morning · {q.index} of {q.total}</span>
          <Button variant="ink" size="sm">Share <ArrowUpRight /></Button>
        </div>
      </div>
    </Card>
  )
}

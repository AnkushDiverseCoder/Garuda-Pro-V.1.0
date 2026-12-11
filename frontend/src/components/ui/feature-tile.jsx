import { cn } from '@/lib/utils'
import { Badge } from './badge'

/* Catalog tile: "By: …" chip, title with a highlighted first word,
   category tag in the corner, short description. tone = violet | peach | lime */
export function FeatureTile({ by, highlight, title, tag, tone = 'violet', description, art, onClick, className }) {
  const hl = { violet: 'bg-violet-soft', peach: 'bg-peach-soft', lime: 'bg-lime-soft' }[tone]
  return (
    <button onClick={onClick} className={cn('group flex w-full flex-col overflow-hidden rounded-2xl border border-border bg-muted/60 text-left transition-all hover:-translate-y-0.5 hover:shadow-lift', className)}>
      <div className="relative flex h-40 flex-col p-3">
        {by && <Badge className="self-start text-[10px]">By: {by}</Badge>}
        <p className="mt-4 pl-6 text-lg font-semibold leading-snug tracking-tight">
          <span className={cn('px-0.5', hl)}>{highlight}</span> {title}
        </p>
        {art && <div className="pointer-events-none absolute bottom-2 right-3 text-muted-foreground/40 transition-transform group-hover:scale-105 [&_svg]:size-14">{art}</div>}
      </div>
      <div className="px-3">
        <Badge variant={tone} shape="tag">{tag}</Badge>
      </div>
      {description && <p className="line-clamp-2 px-3 pb-3 pt-2 text-xs text-muted-foreground">{description}</p>}
    </button>
  )
}

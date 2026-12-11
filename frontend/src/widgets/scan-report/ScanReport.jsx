import { useMemo } from 'react'
import { FileText } from 'lucide-react'
import { cn } from '@/lib/utils'
import { renderMarkdown } from '@/lib/pdf'
import { Card } from '@/components/ui'
import { PdfButton } from '@/components/common'

/* A written AI report (markdown) with its PDF button. Any page can use it. */
export function ScanReport({ title, markdown, note, className }) {
  const html = useMemo(() => renderMarkdown(markdown), [markdown])
  if (!markdown) return null
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="flex min-w-0 flex-1 items-center gap-2 text-lg font-semibold"><FileText className="size-5 shrink-0" />Full report</h2>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
        <PdfButton title={title} markdown={markdown} />
      </div>
      <div className="md-report" dangerouslySetInnerHTML={{ __html: html }} />
    </Card>
  )
}

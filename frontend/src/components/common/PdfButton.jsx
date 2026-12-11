import { FileDown } from 'lucide-react'
import { downloadPdf, downloadPdfSections } from '@/lib/pdf'
import { Button } from '@/components/ui'

/* One PDF button for every report. Give it `markdown`, or `sections`
   ([[heading, markdown], …]) for a multi-part report on separate pages. */
export function PdfButton({ title, markdown, sections, label = 'PDF', variant = 'outline', size = 'sm', className }) {
  const disabled = !(markdown || sections?.length)
  return (
    <Button variant={variant} size={size} className={className} disabled={disabled}
      onClick={() => (sections ? downloadPdfSections(title, sections) : downloadPdf(title, markdown))}>
      <FileDown />{label}
    </Button>
  )
}

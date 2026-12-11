import { FileDown } from 'lucide-react'
import { downloadPdf, downloadPdfSections, printElement } from '@/lib/pdf'
import { Button } from '@/components/ui'

/* One PDF button for every report. Give it `markdown`, or `sections`
   ([[heading, markdown], …]) for a multi-part report on separate pages, or
   `getElement` (() => DOM node) to print a designed report exactly as shown. */
export function PdfButton({ title, markdown, sections, getElement, label = 'PDF', variant = 'outline', size = 'sm', className }) {
  const disabled = !(markdown || sections?.length || getElement)
  const go = () => (getElement ? printElement(title, getElement())
    : sections ? downloadPdfSections(title, sections) : downloadPdf(title, markdown))
  return (
    <Button variant={variant} size={size} className={className} disabled={disabled} onClick={go}>
      <FileDown />{label}
    </Button>
  )
}

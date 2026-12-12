import { FileDown } from 'lucide-react'
import { downloadPdf, downloadPdfSections, printElement } from '@/lib/pdf'
import { Button } from '@/components/ui'

/* One PDF button for every report. Give it `markdown`, or `sections`
   ([[heading, markdown], …]) for a multi-part report on separate pages, or
   `getElement` (() => DOM node) to print a designed report exactly as shown.
   `file` = () => the saved file's name (lib/pdf pdfFileName); made when the
   button is pressed, so the name carries the download time. Without it the
   name is made from the title. */
export function PdfButton({ title, file, markdown, sections, getElement, label = 'PDF', variant = 'outline', size = 'sm', className }) {
  const disabled = !(markdown || sections?.length || getElement)
  const go = () => {
    const name = typeof file === 'function' ? file() : file
    return getElement ? printElement(title, getElement(), name)
      : sections ? downloadPdfSections(title, sections, name) : downloadPdf(title, markdown, name)
  }
  return (
    <Button variant={variant} size={size} className={className} disabled={disabled} onClick={go}>
      <FileDown />{label}
    </Button>
  )
}

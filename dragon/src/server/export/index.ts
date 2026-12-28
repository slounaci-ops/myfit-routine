import { fileBase, loadExport, toText } from './model'
import { toHtml } from './html'
import { toPdf } from './pdf'
import { toDocx } from './docx'
import { HttpError } from '../auth'
const MIME: Record<string, string> = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', html: 'text/html; charset=utf-8', txt: 'text/plain; charset=utf-8' }
export async function exportDocument(id: string, format: string) {
  if (!MIME[format]) throw new HttpError(400, 'Format d’export inconnu.')
  const d = await loadExport(id)
  const data: Buffer = format === 'pdf' ? await toPdf(d) : format === 'docx' ? await toDocx(d) : Buffer.from(format === 'html' ? toHtml(d) : toText(d), 'utf8')
  return { data, mime: MIME[format], name: `${fileBase(d.title)}.${format}` }
}

import { eq } from 'drizzle-orm'
import { getDb } from './db'
import { files } from './schema'
import { HttpError } from './auth'
export const MAX_MB = Number(process.env.MAX_UPLOAD_MB || (process.env.VERCEL ? 4 : 15))
const EXT: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', txt: 'text/plain; charset=utf-8', csv: 'text/csv; charset=utf-8',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet', zip: 'application/zip', ai: 'application/octet-stream', eps: 'application/octet-stream',
}
const SIG: Record<string, (b: Buffer) => boolean> = {
  pdf: (b) => b.subarray(0, 5).toString() === '%PDF-', png: (b) => b.readUInt32BE(0) === 0x89504e47, jpg: (b) => b[0] === 0xff && b[1] === 0xd8, webp: (b) => b.subarray(8, 12).toString() === 'WEBP',
}
export async function readUpload(req: Request) {
  if (Number(req.headers.get('content-length') ?? 0) > (MAX_MB + 1) * 1048576) throw new HttpError(413, `Fichier trop volumineux : ${MAX_MB} Mo au maximum.`)
  const form = await req.formData().catch(() => { throw new HttpError(400, 'Envoi illisible.') }), f = form.get('file')
  if (!(f instanceof File) || !f.size) throw new HttpError(400, 'Aucun fichier reçu.')
  if (f.size > MAX_MB * 1048576) throw new HttpError(413, `Fichier trop volumineux : ${MAX_MB} Mo au maximum.`)
  return { form, name: f.name.replace(/[\\/\0]/g, '-').slice(0, 200), buf: Buffer.from(await f.arrayBuffer()) }
}
export async function storeFile(name: string, buf: Buffer, imageOnly = false) {
  const ext = name.split('.').pop()?.toLowerCase() ?? '', mime = EXT[ext], sig = SIG[ext === 'jpeg' ? 'jpg' : ext]
  if (!mime) throw new HttpError(400, 'Type de fichier non pris en charge.')
  if (imageOnly && !['png', 'jpg', 'jpeg'].includes(ext)) throw new HttpError(400, 'Utilisez une image PNG ou JPEG : ce sont les formats repris dans les documents PDF et Word.')
  if (sig && (buf.length < 12 || !sig(buf))) throw new HttpError(400, 'Le contenu du fichier ne correspond pas à son extension.')
  const [f] = await (await getDb()).insert(files).values({ name, mime, size: buf.length, data: buf.toString('base64') }).returning({ id: files.id, name: files.name, size: files.size })
  return f
}
export async function getFile(id: string) {
  const [f] = await (await getDb()).select().from(files).where(eq(files.id, id))
  if (!f) throw new HttpError(404, 'Fichier introuvable.')
  return f
}

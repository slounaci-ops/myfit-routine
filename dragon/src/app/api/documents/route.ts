import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { route } from '@/server/http'
import { getDb } from '@/server/db'
import { documents, documentVersions, partners } from '@/server/schema'
import { readUpload, storeFile } from '@/server/files'
import { log } from '@/server/resources'
import { FOLDERS } from '@/lib/constants'
export const GET = route('lecture', async () => {
  const db = await getDb()
  const { sections: _s, ...cols } = (await import('drizzle-orm')).getTableColumns(documents)
  return db.select({ ...cols, partnerName: partners.name }).from(documents).leftJoin(partners, eq(partners.id, documents.partnerId)).orderBy(desc(documents.updatedAt))
})
export const POST = route('collaborateur', async (req, { user }) => {
  const { form, name, buf } = await readUpload(req)
  const v = z.object({ folder: z.enum(FOLDERS.map((f) => f[0]) as [string]), title: z.string().max(300), partnerId: z.string().nullable() }).parse({ folder: form.get('folder'), title: String(form.get('title') ?? ''), partnerId: form.get('partnerId') || null })
  const f = await storeFile(name, buf), db = await getDb()
  const [d] = await db.insert(documents).values({ folder: v.folder, title: v.title.trim() || name, partnerId: v.partnerId, fileId: f.id, generatedBy: 'import' }).returning()
  await db.insert(documentVersions).values({ documentId: d.id, version: 1, fileId: f.id, author: user.name, reason: 'Import' })
  if (d.partnerId) await log(d.partnerId, 'document', `Document importé : ${d.title}`, user.name)
  return d
})

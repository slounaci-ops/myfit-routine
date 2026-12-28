import { desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { route } from '@/server/http'
import { HttpError } from '@/server/auth'
import { getDb } from '@/server/db'
import { contacts, documents, documentVersions, partners } from '@/server/schema'
import { deleteDocument, getEvent, getRights } from '@/server/resources'
import { docWarnings, saveVersion } from '@/server/generate'
import { FOLDERS } from '@/lib/constants'
type P = { id: string }
export const GET = route<P>('lecture', async (_r, { params }) => {
  const db = await getDb(), [d] = await db.select().from(documents).where(eq(documents.id, params.id))
  if (!d) throw new HttpError(404, 'Document introuvable.')
  const [versions, [p], cs, event, rights] = await Promise.all([
    db.select().from(documentVersions).where(eq(documentVersions.documentId, d.id)).orderBy(desc(documentVersions.version)),
    d.partnerId ? db.select({ id: partners.id, name: partners.name, email: partners.email }).from(partners).where(eq(partners.id, d.partnerId)) : Promise.resolve([]),
    d.partnerId ? db.select().from(contacts).where(eq(contacts.partnerId, d.partnerId)).orderBy(desc(contacts.isMain)) : Promise.resolve([]), getEvent(), getRights(),
  ])
  return { document: d, versions, partner: p ?? null, recipients: [...new Set([...cs.map((c) => c.email), p?.email ?? ''].filter(Boolean))], warnings: d.sections ? docWarnings(d, { rights, event }) : [] }
})
const body = z.strictObject({
  title: z.string().trim().min(1).max(300).optional(), folder: z.enum(FOLDERS.map((f) => f[0]) as [string]).optional(), partnerId: z.string().nullable().optional(), subject: z.string().max(400).optional(),
  sections: z.array(z.object({ key: z.string().max(60), title: z.string().max(300), content: z.string().max(40000), kind: z.enum(['cover', 'text']).optional() })).max(40).optional(),
})
export const PATCH = route<P>('collaborateur', async (req, { params, user }) => {
  const v = body.parse(await req.json())
  if (v.sections || v.subject !== undefined) return saveVersion(params.id, v, user, 'Modification manuelle')
  const [d] = await (await getDb()).update(documents).set(v).where(eq(documents.id, params.id)).returning()
  if (!d) throw new HttpError(404, 'Document introuvable.')
  return d
})
export const DELETE = route<P>('sponsoring', async (_r, { params }) => { await deleteDocument(params.id) })

import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { route } from '@/server/http'
import { HttpError } from '@/server/auth'
import { getDb } from '@/server/db'
import { documents, documentVersions } from '@/server/schema'
import { saveVersion } from '@/server/generate'
import { readUpload, storeFile } from '@/server/files'
/** Restaure une version (JSON) ou dépose une nouvelle version d'un fichier (formulaire). */
export const POST = route<{ id: string }>('collaborateur', async (req, { params, user }) => {
  const db = await getDb()
  if ((req.headers.get('content-type') ?? '').includes('multipart')) {
    const [d] = await db.select().from(documents).where(eq(documents.id, params.id))
    if (!d || d.sections) throw new HttpError(400, 'Ce document n’accepte pas de nouveau fichier.')
    const { name, buf } = await readUpload(req), f = await storeFile(name, buf)
    await db.update(documents).set({ fileId: f.id }).where(eq(documents.id, d.id))
    return saveVersion(d.id, {}, user, `Nouveau fichier : ${name}`)
  }
  const { version } = z.object({ version: z.number().int() }).parse(await req.json())
  const [v] = await db.select().from(documentVersions).where(and(eq(documentVersions.documentId, params.id), eq(documentVersions.version, version)))
  if (!v) throw new HttpError(404, 'Version introuvable.')
  if (v.fileId) await db.update(documents).set({ fileId: v.fileId }).where(eq(documents.id, params.id))
  return saveVersion(params.id, v.sections ? { subject: v.subject, sections: v.sections } : {}, user, `Restauration de la version ${version}`)
})

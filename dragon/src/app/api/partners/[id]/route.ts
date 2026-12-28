import { and, desc, eq } from 'drizzle-orm'
import { route } from '@/server/http'
import { HttpError } from '@/server/auth'
import { duplicatePartner, listResource, loadPartners } from '@/server/resources'
import { getDb } from '@/server/db'
import { documents, researches } from '@/server/schema'
export const GET = route<{ id: string }>('lecture', async (_r, { params }) => {
  const [partner] = await loadPartners([params.id])
  if (!partner) throw new HttpError(404, 'Fiche partenaire introuvable.')
  const db = await getDb()
  const own = (r: string) => listResource(r, params.id)
  const [contacts, interactions, tasks, contributions, calendar, docs, [pending]] = await Promise.all([
    own('contacts'), own('interactions'), own('tasks'), own('contributions'), own('calendar'),
    db.select().from(documents).where(eq(documents.partnerId, params.id)).orderBy(desc(documents.updatedAt)),
    db.select().from(researches).where(and(eq(researches.partnerId, params.id), eq(researches.status, 'en_attente'))).orderBy(desc(researches.createdAt)).limit(1),
  ])
  return { partner, contacts, interactions, tasks, contributions, calendar, documents: docs, pendingResearch: pending ?? null }
})
export const POST = route<{ id: string }>('sponsoring', (_r, { params, user }) => duplicatePartner(params.id, user))

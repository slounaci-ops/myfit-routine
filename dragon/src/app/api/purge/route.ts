import { inArray } from 'drizzle-orm'
import { route } from '@/server/http'
import { getDb } from '@/server/db'
import { contacts, partners, researches } from '@/server/schema'
import { CLOSED } from '@/lib/constants'
/** RGPD : supprime les interlocuteurs et résultats de recherche des prospects refusés, sans réponse ou archivés. */
export const POST = route('admin', async () => {
  const db = await getDb(), ids = (await db.select({ id: partners.id }).from(partners).where(inArray(partners.status, CLOSED))).map((p) => p.id)
  if (!ids.length) return { contacts: 0, partners: 0 }
  const c = await db.delete(contacts).where(inArray(contacts.partnerId, ids)).returning({ id: contacts.id })
  await db.delete(researches).where(inArray(researches.partnerId, ids))
  return { contacts: c.length, partners: ids.length }
})

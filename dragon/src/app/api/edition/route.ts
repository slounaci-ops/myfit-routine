import { isNotNull, isNull, ne } from 'drizzle-orm'
import { z } from 'zod'
import { route } from '@/server/http'
import { getDb, eventTaskRows, partnerTaskRows } from '@/server/db'
import * as t from '@/server/schema'
import { getEvent } from '@/server/resources'
/** Prépare un nouvel événement : conserve l'annuaire, les documents et les postes de budget, remet à zéro le suivi. */
export const POST = route('admin', async (req) => {
  const { nom } = z.object({ nom: z.string().trim().min(2).max(200) }).parse(await req.json()), event = await getEvent(), db = await getDb()
  await db.transaction(async (tx) => {
    await tx.delete(t.contributions); await tx.delete(t.expenses); await tx.delete(t.revenues); await tx.delete(t.calendar)
    await tx.delete(t.tasks).where(isNotNull(t.tasks.partnerId)); await tx.delete(t.tasks).where(isNull(t.tasks.partnerId))
    await tx.insert(t.tasks).values(eventTaskRows())
    await tx.update(t.partners).set({ status: 'a_rechercher', firstContactAt: null, lastFollowupAt: null, nextAction: '', offerId: null }).where(ne(t.partners.status, 'archive'))
    const rows = (await tx.select().from(t.partners)).filter((p) => p.kind === 'entreprise').flatMap((p) => partnerTaskRows(p.id))
    for (let i = 0; i < rows.length; i += 500) await tx.insert(t.tasks).values(rows.slice(i, i + 500))
    await tx.update(t.settings).set({ value: { ...event, nom, dateDebut: '', dateFin: '', periode: '', salle: '', adresseLieu: '', confirmation: 'projet' } }).where((await import('drizzle-orm')).eq(t.settings.key, 'event'))
    await tx.update(t.settings).set({ value: {} }).where((await import('drizzle-orm')).eq(t.settings.key, 'rights'))
  })
})

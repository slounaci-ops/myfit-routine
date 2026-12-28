import { timingSafeEqual } from 'node:crypto'
import { sql } from 'drizzle-orm'
import { route } from '@/server/http'
import { HttpError, hashPassword, hasUsers, openSession } from '@/server/auth'
import { getDb } from '@/server/db'
import { users } from '@/server/schema'
import { userSchema } from '@/server/validation'

/** Création du premier compte administrateur. Impossible dès qu'un compte existe. */
export const POST = route(null, async (req) => {
  const { token = '', ...rest } = (await req.json()) as Record<string, string>
  if (await hasUsers()) throw new HttpError(403, 'L’application est déjà initialisée.')
  const expected = process.env.SETUP_TOKEN ?? ''
  if (!expected && process.env.VERCEL) throw new HttpError(503, 'Définissez SETUP_TOKEN sur le serveur avant de créer le premier compte.')
  if (expected) { const a = Buffer.from(token), b = Buffer.from(expected); if (a.length !== b.length || !timingSafeEqual(a, b)) throw new HttpError(403, 'Code d’installation incorrect.') }
  const v = userSchema.parse({ ...rest, role: 'admin' }), passwordHash = await hashPassword(v.password), db = await getDb()
  const u = await db.transaction(async (tx) => {
    await tx.execute(sql`lock table users in exclusive mode`)
    if ((await tx.select({ id: users.id }).from(users).limit(1)).length) throw new HttpError(403, 'L’application est déjà initialisée.')
    return (await tx.insert(users).values({ email: v.email, name: v.name, role: 'admin', passwordHash }).returning())[0]
  })
  await openSession(u.id)
})

import { and, eq, ne } from 'drizzle-orm'
import { z } from 'zod'
import { route } from '@/server/http'
import { HttpError, hashPassword } from '@/server/auth'
import { getDb } from '@/server/db'
import { sessions, users } from '@/server/schema'
import { password } from '@/server/validation'
import { ROLES } from '@/server/validation-keys'
async function keepOneAdmin(id: string) {
  const db = await getDb()
  if (!(await db.select({ id: users.id }).from(users).where(and(eq(users.role, 'admin'), eq(users.active, true), ne(users.id, id))).limit(1)).length) throw new HttpError(409, 'Il doit rester au moins un administrateur actif.')
}
export const PATCH = route<{ id: string }>('admin', async (req, { params }) => {
  const { password: pw, ...v } = z.strictObject({ name: z.string().trim().min(1).max(120).optional(), role: z.enum(ROLES).optional(), active: z.boolean().optional(), password: password.optional() }).parse(await req.json())
  if ((v.role && v.role !== 'admin') || v.active === false) await keepOneAdmin(params.id)
  const db = await getDb(), set = { ...v, ...(pw ? { passwordHash: await hashPassword(pw) } : {}) }
  if (Object.keys(set).length) await db.update(users).set(set).where(eq(users.id, params.id))
  if (pw || v.active === false) await db.delete(sessions).where(eq(sessions.userId, params.id))
})
export const DELETE = route<{ id: string }>('admin', async (_r, { params }) => { await keepOneAdmin(params.id); await (await getDb()).delete(users).where(eq(users.id, params.id)) })

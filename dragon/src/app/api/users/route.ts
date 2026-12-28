import { asc, eq } from 'drizzle-orm'
import { route } from '@/server/http'
import { HttpError, hashPassword } from '@/server/auth'
import { getDb } from '@/server/db'
import { users } from '@/server/schema'
import { userSchema } from '@/server/validation'
const cols = { id: users.id, email: users.email, name: users.name, role: users.role, active: users.active }
export const GET = route('admin', async () => (await getDb()).select(cols).from(users).orderBy(asc(users.name)))
export const POST = route('admin', async (req) => {
  const { password, ...v } = userSchema.parse(await req.json()), db = await getDb()
  if ((await db.select({ id: users.id }).from(users).where(eq(users.email, v.email))).length) throw new HttpError(409, 'Un compte utilise déjà cette adresse.')
  return (await db.insert(users).values({ ...v, passwordHash: await hashPassword(password) }).returning(cols))[0]
})

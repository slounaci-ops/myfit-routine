import { randomBytes, scrypt as _scrypt, timingSafeEqual, createHash, type ScryptOptions } from 'node:crypto'
import { cookies } from 'next/headers'
import { and, eq, gt, lt } from 'drizzle-orm'
import { getDb } from './db'
import { loginAttempts, sessions, users } from './schema'
import { hasRole, type Role } from '@/lib/constants'

const COOKIE = 'dragon_session'
const DAYS = 14
const OPTS: ScryptOptions = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
const scrypt = (pw: string, salt: Buffer) => new Promise<Buffer>((ok, ko) => _scrypt(pw.normalize('NFKC'), salt, 64, OPTS, (e, k) => (e ? ko(e) : ok(k))))
export async function hashPassword(pw: string) { const salt = randomBytes(16); return `${salt.toString('hex')}:${(await scrypt(pw, salt)).toString('hex')}` }
async function verify(pw: string, stored: string) {
  const [s, h] = stored.split(':'); const k = await scrypt(pw, Buffer.from(s, 'hex')); const e = Buffer.from(h, 'hex')
  return k.length === e.length && timingSafeEqual(k, e)
}
const DUMMY = `${'00'.repeat(16)}:${'00'.repeat(64)}`
const sha = (t: string) => createHash('sha256').update(t).digest('hex')

export type SessionUser = { id: string; email: string; name: string; role: Role }
export class HttpError extends Error { constructor(public status: number, message: string) { super(message) } }

export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return null
  const db = await getDb()
  const [row] = await db.select({ id: users.id, email: users.email, name: users.name, role: users.role }).from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId)).where(and(eq(sessions.tokenHash, sha(token)), gt(sessions.expiresAt, new Date()), eq(users.active, true)))
  return (row as SessionUser) ?? null
}
export async function requireRole(min: Role): Promise<SessionUser> {
  const u = await currentUser()
  if (!u) throw new HttpError(401, 'Votre session a expiré. Reconnectez-vous.')
  if (!hasRole(u.role, min)) throw new HttpError(403, 'Votre rôle ne permet pas cette action.')
  return u
}
export async function hasUsers() { return (await (await getDb()).select({ id: users.id }).from(users).limit(1)).length > 0 }

export async function openSession(userId: string) {
  const db = await getDb(), token = randomBytes(32).toString('base64url')
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()))
  await db.insert(sessions).values({ tokenHash: sha(token), userId, expiresAt: new Date(Date.now() + DAYS * 864e5) })
  const secure = process.env.APP_URL?.startsWith('https://') || !!process.env.VERCEL
  ;(await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: DAYS * 86400 })
}
export async function closeSession() {
  const jar = await cookies(), token = jar.get(COOKIE)?.value
  if (token) await (await getDb()).delete(sessions).where(eq(sessions.tokenHash, sha(token)))
  jar.delete(COOKIE)
}
export async function login(email: string, password: string) {
  const db = await getDb(), key = email.trim().toLowerCase()
  const [att] = await db.select().from(loginAttempts).where(eq(loginAttempts.key, key))
  const live = att && att.resetAt > new Date()
  if (live && att.count >= 8) throw new HttpError(429, 'Trop de tentatives. Réessayez dans quinze minutes.')
  const [u] = await db.select().from(users).where(eq(users.email, key))
  const ok = await verify(password, u?.passwordHash ?? DUMMY)
  if (!u || !ok || !u.active) {
    const v = { count: live ? att.count + 1 : 1, resetAt: live ? att.resetAt : new Date(Date.now() + 15 * 60e3) }
    await db.insert(loginAttempts).values({ key, ...v }).onConflictDoUpdate({ target: loginAttempts.key, set: v })
    throw new HttpError(401, 'Email ou mot de passe incorrect.')
  }
  await db.delete(loginAttempts).where(eq(loginAttempts.key, key))
  await openSession(u.id)
}

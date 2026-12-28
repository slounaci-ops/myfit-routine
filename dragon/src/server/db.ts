import path from 'node:path'
import fs from 'node:fs'
import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator'
import * as schema from './schema'
import { PARTNER_STEPS, EVENT_CATEGORIES } from '@/lib/constants'
import { DEFAULT_EVENT, DEFAULT_SETTINGS } from '@/lib/event'
import { SEED_BUDGET, SEED_EVENT_TASKS, SEED_OFFERS, seedPartnerRows } from './seed-data'

export type DB = NodePgDatabase<typeof schema>
const g = globalThis as unknown as { __dragonDb?: Promise<DB> }
const migrationsFolder = path.join(process.cwd(), 'drizzle')
export const usesEmbeddedDb = () => !process.env.DATABASE_URL

async function open(): Promise<DB> {
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg')
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DATABASE_POOL_MAX || 5), ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: true, ca: process.env.DATABASE_CA_CERT || undefined } : undefined })
    pool.on('error', (e) => console.error('Connexion PostgreSQL interrompue :', e.message))
    const client = await pool.connect()
    try {
      // Verrou : une seule instance applique les migrations et le jeu initial.
      await client.query('select pg_advisory_lock(72027)')
      const one = drizzlePg(client, { schema })
      await migratePg(one, { migrationsFolder })
      await seed(one)
    } finally { await client.query('select pg_advisory_unlock(72027)').catch(() => {}); client.release() }
    return drizzlePg(pool, { schema })
  }
  if (process.env.VERCEL) throw new Error('DATABASE_URL est obligatoire sur un hébergement sans disque persistant.')
  const { PGlite } = await import('@electric-sql/pglite')
  const { drizzle } = await import('drizzle-orm/pglite')
  const { migrate } = await import('drizzle-orm/pglite/migrator')
  const dir = path.resolve(process.env.PGLITE_DIR || 'data/pg')
  fs.mkdirSync(path.dirname(dir), { recursive: true })
  const client = await PGlite.create(dir)
  const db = drizzle(client, { schema })
  await migrate(db, { migrationsFolder })
  await seed(db as unknown as DB)
  return db as unknown as DB
}
export function getDb(): Promise<DB> {
  return (g.__dragonDb ??= open().catch((e) => { g.__dragonDb = undefined; throw e }))
}

type Tx = Pick<DB, 'insert' | 'select' | 'update' | 'delete'>
export function partnerTaskRows(partnerId: string) {
  return PARTNER_STEPS.map(([stepKey, title, fin], position) => ({
    partnerId, stepKey, title, position, financialOnly: !!fin,
    ...(stepKey === 'identifiee' ? { status: 'terminee', progress: 100 } : {}),
  }))
}
export async function insertPartners(tx: Tx, rows: (typeof schema.partners.$inferInsert)[]) {
  if (!rows.length) return []
  const made = await tx.insert(schema.partners).values(rows).returning()
  const tasks = made.filter((p) => p.kind === 'entreprise').flatMap((p) => partnerTaskRows(p.id))
  for (let i = 0; i < tasks.length; i += 500) await tx.insert(schema.tasks).values(tasks.slice(i, i + 500))
  return made
}
export function eventTaskRows() {
  return SEED_EVENT_TASKS.map(([category, title, priority = 'moyenne']) => ({ category, title, priority, position: EVENT_CATEGORIES.indexOf(category) }))
}
async function seed(db: DB) {
  if ((await db.select({ k: schema.settings.key }).from(schema.settings)).some((s) => s.k === 'seeded')) return
  await db.transaction(async (tx) => {
    await tx.insert(schema.settings).values([
      { key: 'event', value: DEFAULT_EVENT }, { key: 'app', value: DEFAULT_SETTINGS }, { key: 'rights', value: {} }, { key: 'seeded', value: true },
    ]).onConflictDoNothing()
    await insertPartners(tx, seedPartnerRows())
    await tx.insert(schema.budgetLines).values(SEED_BUDGET.map(([key, label, saturday, weekend, toComplete], position) => ({ key, label, saturday, weekend, toComplete: !!toComplete, position })))
    await tx.insert(schema.offers).values(SEED_OFFERS.map((o, position) => ({ ...o, position })))
    await tx.insert(schema.tasks).values(eventTaskRows())
  })
}

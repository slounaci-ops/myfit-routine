import { and, asc, desc, eq, getTableColumns, inArray, isNull, sql, type SQL } from 'drizzle-orm'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'
import { z } from 'zod'
import * as t from './schema'
import { getDb, insertPartners, partnerTaskRows } from './db'
import { HttpError, type SessionUser } from './auth'
import * as K from '@/lib/constants'
import { computeScore, scoreTotal } from '@/lib/score'
import { findDuplicates } from '@/lib/companies'
import { addDays, dateFr, today, DEFAULT_EVENT, DEFAULT_SETTINGS, type AppSettings, type EventInfo, type RightsState } from '@/lib/event'
import { computeFinance } from '@/lib/finance'
import type { FieldMeta } from '@/lib/types'

const keys = (l: readonly (readonly [string, ...unknown[]])[]) => l.map((x) => x[0])
const ENUMS: Record<string, Record<string, string[]>> = {
  partners: { kind: ['entreprise', 'piste'], category: keys(K.CATEGORIES), partnershipType: keys(K.PARTNERSHIP_TYPES), priority: keys(K.PRIORITIES), status: keys(K.STATUSES) },
  contacts: { status: keys(K.FACT_STATUSES) }, interactions: { type: keys(K.INTERACTION_TYPES) },
  tasks: { status: keys(K.TASK_STATUSES), priority: keys(K.PRIORITIES) }, expenses: { status: ['engagee', 'payee'] },
  contributions: { kind: ['financier', 'nature'] }, revenues: { type: ['billetterie', 'gala', 'autre'] },
  offers: { kind: ['financier', 'nature', 'institutionnel', 'media', 'mesure'] }, calendar: { type: keys(K.CALENDAR_TYPES), status: ['a_faire', 'faite', 'annulee'] },
}
const RIGHT_KEYS = keys(K.RIGHTS)
const JSON_FIELDS: Record<string, z.ZodType> = {
  perks: z.array(z.object({ label: z.string().trim().min(1).max(300), right: z.string().refine((v) => RIGHT_KEYS.includes(v), 'droit inconnu').optional() })).max(40),
  score: z.array(z.object({ key: z.string().max(40), label: z.string().max(80), max: z.number(), value: z.number().min(0).max(20), reason: z.string().max(500), basis: z.literal('manuel') })).max(7).nullable(),
  input: z.record(z.string(), z.number()),
}
const HIDDEN = ['id', 'createdAt', 'updatedAt', 'meta', 'stepKey']
type Table = typeof t.partners // les tables partagent les colonnes utiles : id
export const RESOURCES: Record<string, { table: unknown; write: K.Role; del: K.Role; order: () => SQL[] }> = {
  partners: { table: t.partners, write: 'sponsoring', del: 'sponsoring', order: () => [asc(t.partners.name)] },
  contacts: { table: t.contacts, write: 'sponsoring', del: 'sponsoring', order: () => [desc(t.contacts.isMain), asc(t.contacts.createdAt)] },
  interactions: { table: t.interactions, write: 'collaborateur', del: 'sponsoring', order: () => [desc(t.interactions.createdAt)] },
  tasks: { table: t.tasks, write: 'collaborateur', del: 'collaborateur', order: () => [asc(t.tasks.position), asc(t.tasks.createdAt)] },
  budgetLines: { table: t.budgetLines, write: 'organisateur', del: 'organisateur', order: () => [asc(t.budgetLines.position)] },
  expenses: { table: t.expenses, write: 'organisateur', del: 'organisateur', order: () => [desc(t.expenses.createdAt)] },
  contributions: { table: t.contributions, write: 'sponsoring', del: 'sponsoring', order: () => [desc(t.contributions.createdAt)] },
  revenues: { table: t.revenues, write: 'organisateur', del: 'organisateur', order: () => [asc(t.revenues.label)] },
  offers: { table: t.offers, write: 'organisateur', del: 'organisateur', order: () => [asc(t.offers.position)] },
  calendar: { table: t.calendar, write: 'collaborateur', del: 'collaborateur', order: () => [asc(t.calendar.date), asc(t.calendar.time)] },
  templates: { table: t.templates, write: 'sponsoring', del: 'sponsoring', order: () => [asc(t.templates.name)] },
  scenarios: { table: t.scenarios, write: 'organisateur', del: 'organisateur', order: () => [desc(t.scenarios.createdAt)] },
}
export const resource = (name: string) => {
  const r = Object.hasOwn(RESOURCES, name) ? RESOURCES[name] : undefined
  if (!r) throw new HttpError(404, 'Ressource inconnue.')
  return { ...r, table: r.table as Table }
}
const REQUIRED: Record<string, string[]> = { partners: ['name'], tasks: ['title'], budgetLines: ['label'], expenses: ['label'], revenues: ['label'], offers: ['name'], calendar: ['title', 'date'], templates: ['name'], scenarios: ['name'], contacts: ['partnerId'], interactions: ['partnerId'], contributions: ['partnerId', 'kind'] }

/** Validation déduite des colonnes : tout champ inconnu ou réservé est refusé. */
export function validator(name: string, partial: boolean) {
  const shape: Record<string, z.ZodType> = {}
  for (const [k, c] of Object.entries(getTableColumns(resource(name).table as Table))) {
    if (HIDDEN.includes(k)) continue
    const col = c as unknown as { columnType: string; dataType: string; notNull: boolean }
    let s: z.ZodType
    if (JSON_FIELDS[k]) s = JSON_FIELDS[k]
    else if (ENUMS[name]?.[k]) s = z.enum(ENUMS[name][k] as [string])
    else if (col.columnType.startsWith('PgDate')) s = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date attendue au format AAAA-MM-JJ').refine((v) => !Number.isNaN(Date.parse(v)), 'date invalide')
    else if (col.dataType === 'boolean') s = z.boolean()
    else if (k === 'progress') s = z.number().int().min(0).max(100)
    else if (k === 'position') s = z.number().finite()
    else if (col.dataType === 'number') s = z.number().finite().min(0, 'valeur positive attendue').max(1e9)
    else if (REQUIRED[name]?.includes(k)) s = z.string().trim().min(1, 'champ obligatoire').max(400)
    else s = z.string().max(20000)
    if (!col.notNull) s = z.preprocess((v) => (v === '' ? null : v), s.nullable())
    shape[k] = !partial && REQUIRED[name]?.includes(k) ? s : s.optional()
  }
  return z.strictObject(shape)
}

const cleanUrl = (v: unknown) => {
  if (typeof v !== 'string' || !v.trim()) return v
  const u = /^[a-z][a-z0-9+.-]*:/i.test(v.trim()) ? v.trim() : `https://${v.trim()}`
  if (!/^https?:\/\//i.test(u)) throw new HttpError(400, 'Adresse internet invalide : elle doit commencer par http ou https.')
  return u
}
export const TRACKED = ['siren', 'sector', 'website', 'address', 'postalCode', 'city', 'country', 'phone', 'email', 'contactPage', 'marketingDept', 'communicationDept', 'sponsoringDept', 'sportsHistory', 'strategy']

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const [r] = await (await getDb()).select().from(t.settings).where(eq(t.settings.key, key))
  return r ? ({ ...fallback, ...(r.value as object) } as T) : fallback
}
export const getEvent = () => getSetting<EventInfo>('event', DEFAULT_EVENT)
export const getApp = () => getSetting<AppSettings>('app', DEFAULT_SETTINGS)
export const getRights = () => getSetting<RightsState>('rights', {})

export async function log(partnerId: string, type: string, title: string, author: string, content = '') {
  await (await getDb()).insert(t.interactions).values({ partnerId, type, title, content, author })
}
export async function tick(partnerId: string, ...steps: string[]) {
  await (await getDb()).update(t.tasks).set({ status: 'terminee', progress: 100 }).where(and(eq(t.tasks.partnerId, partnerId), inArray(t.tasks.stepKey, steps)))
}
/** Fait avancer un statut sans jamais le faire reculer. */
export async function advance(partnerId: string, status: string, author: string) {
  const db = await getDb()
  const [p] = await db.select({ status: t.partners.status }).from(t.partners).where(eq(t.partners.id, partnerId))
  if (!p || K.CLOSED.includes(p.status) || K.statusRank(p.status) >= K.statusRank(status)) return
  await db.update(t.partners).set({ status }).where(eq(t.partners.id, partnerId))
  await log(partnerId, 'statut', `${K.statusLabel(p.status)} → ${K.statusLabel(status)}`, author)
}

/** Fiches enrichies : score, avancement, prochaine relance et montants issus des contributions. */
export async function loadPartners(ids?: string[]) {
  const db = await getDb()
  const only = (c: AnyPgColumn) => (ids ? inArray(c, ids) : undefined)
  const [ps, cs, contr, ts, cal] = await Promise.all([
    db.select().from(t.partners).where(only(t.partners.id)).orderBy(asc(t.partners.position), asc(t.partners.name)),
    db.select({ partnerId: t.contacts.partnerId, email: t.contacts.email }).from(t.contacts).where(only(t.contacts.partnerId)),
    db.select().from(t.contributions).where(only(t.contributions.partnerId)),
    db.select({ partnerId: t.tasks.partnerId, stepKey: t.tasks.stepKey, status: t.tasks.status }).from(t.tasks).where(ids ? inArray(t.tasks.partnerId, ids) : sql`${t.tasks.partnerId} is not null`),
    db.select({ partnerId: t.calendar.partnerId, date: t.calendar.date }).from(t.calendar).where(and(eq(t.calendar.type, 'relance'), eq(t.calendar.status, 'a_faire'), only(t.calendar.partnerId))),
  ])
  const by = <T extends { partnerId: string | null }>(a: T[]) => { const m = new Map<string, T[]>(); for (const x of a) if (x.partnerId) { const l = m.get(x.partnerId); if (l) l.push(x); else m.set(x.partnerId, [x]) } return m }
  const C = by(cs), N = by(contr), T = by(ts), F = by(cal)
  return ps.map((p) => {
    const own = T.get(p.id)?.filter((x) => K.stepApplies(x.stepKey, p.partnershipType)) ?? [], co = N.get(p.id) ?? []
    const criteria = computeScore({ ...p, contacts: C.get(p.id)?.length ?? 0 }, p.score)
    const total = (kind: string, f: 'confirmed' | 'realized') => co.filter((x) => x.kind === kind).reduce((s, x) => s + x[f], 0)
    return {
      ...p, criteria, scoreTotal: scoreTotal(criteria), contactCount: C.get(p.id)?.length ?? 0,
      progress: own.length ? Math.round((own.filter((x) => x.status === 'terminee').length / own.length) * 100) : 0,
      nextFollowup: (F.get(p.id) ?? []).map((x) => x.date).sort()[0] ?? null,
      cashConfirmed: total('financier', 'confirmed'), cashReceived: total('financier', 'realized'), inKindConfirmed: total('nature', 'confirmed'), inKindRealized: total('nature', 'realized'),
    }
  })
}
export type PartnerView = Awaited<ReturnType<typeof loadPartners>>[number]

export async function listResource(name: string, partnerId?: string | null) {
  if (name === 'partners') return loadPartners()
  const db = await getDb(), r = resource(name)
  const col = (r.table as unknown as { partnerId?: typeof t.tasks.partnerId }).partnerId
  const where = partnerId && col ? (partnerId === 'aucun' ? isNull(col) : eq(col, partnerId)) : undefined
  return db.select().from(r.table).where(where).orderBy(...r.order())
}

type Row = Record<string, unknown>
export async function createResource(name: string, body: Row, user: SessionUser) {
  const db = await getDb(), r = resource(name)
  if (name === 'partners') {
    const { force, nextFollowup, ...rest } = body
    const v = validator(name, false).parse(rest) as typeof t.partners.$inferInsert
    if (!force) {
      const dup = findDuplicates({ name: v.name, website: v.website, siren: v.siren }, await db.select().from(t.partners))
      if (dup.length) throw new HttpError(409, `Doublon probable avec : ${dup.map((d) => d.name).join(', ')}.`)
    }
    v.website = cleanUrl(v.website) as string; v.contactPage = cleanUrl(v.contactPage) as string
    v.meta = manualMeta({}, v as Row)
    const [p] = await insertPartners(db, [{ category: 'entreprise', ...v, position: 0 }])
    if (typeof nextFollowup === 'string' && nextFollowup) await setFollowup(p.id, nextFollowup)
    await log(p.id, 'note', 'Fiche créée', user.name)
    return p
  }
  const v = validator(name, false).parse(body) as Row
  if (name === 'interactions') v.author = user.name
  if (name === 'tasks') syncTask(v)
  const [row] = await db.insert(r.table).values(v as never).returning()
  if (name === 'contacts') { if (v.isMain) await onlyMain(row.id, v.partnerId as string); await tick(v.partnerId as string, 'interlocuteur') }
  if (name === 'contributions') await afterContribution(row as never, user)
  return row
}
function syncTask(v: Row) {
  if (v.status === 'terminee') v.progress = 100
  else if (v.status !== undefined && v.progress === 100) v.progress = 0
  else if (v.progress === 100) v.status = 'terminee'
}
function manualMeta(meta: Record<string, FieldMeta>, v: Row, before?: Row) {
  const m = { ...meta }
  for (const k of TRACKED) if (k in v && v[k] !== (before?.[k] ?? '')) { if (v[k]) m[k] = { status: 'manuel', checkedAt: today() }; else delete m[k] }
  return m
}
async function onlyMain(id: string, partnerId: string) {
  await (await getDb()).update(t.contacts).set({ isMain: false }).where(and(eq(t.contacts.partnerId, partnerId), sql`${t.contacts.id} <> ${id}`))
}
async function afterContribution(c: typeof t.contributions.$inferSelect, user: SessionUser) {
  if (c.confirmed > 0) await tick(c.partnerId, 'accord', ...(c.kind === 'nature' ? ['nature'] : []))
  if (c.kind === 'financier' && c.realized > 0 && c.realized >= c.confirmed) await tick(c.partnerId, 'paiement')
  if (c.confirmed > 0) await advance(c.partnerId, 'accord', user.name)
}
export async function setFollowup(partnerId: string, date: string | null) {
  const db = await getDb()
  const pending = await db.select().from(t.calendar).where(and(eq(t.calendar.partnerId, partnerId), eq(t.calendar.type, 'relance'), eq(t.calendar.status, 'a_faire'))).orderBy(asc(t.calendar.date))
  if (!date) { if (pending[0]) await db.update(t.calendar).set({ status: 'annulee' }).where(eq(t.calendar.id, pending[0].id)); return }
  if (pending[0]) await db.update(t.calendar).set({ date }).where(eq(t.calendar.id, pending[0].id))
  else {
    const [p] = await db.select({ name: t.partners.name }).from(t.partners).where(eq(t.partners.id, partnerId))
    await db.insert(t.calendar).values({ partnerId, type: 'relance', title: `Relancer ${p?.name ?? ''}`, date })
  }
}

export async function updateResource(name: string, id: string, body: Row, user: SessionUser) {
  const db = await getDb(), r = resource(name)
  const { nextFollowup, ...rest } = body
  const v = validator(name, true).parse(name === 'partners' ? rest : body) as Row
  const [before] = await db.select().from(r.table).where(eq(r.table.id, id))
  if (!before) throw new HttpError(404, 'Élément introuvable. Il a peut-être été supprimé.')
  if (name === 'partners') {
    if ('website' in v) v.website = cleanUrl(v.website)
    if ('contactPage' in v) v.contactPage = cleanUrl(v.contactPage)
    v.meta = manualMeta(before.meta, v, before as unknown as Row)
    if (v.status === 'archive') v.archived = true
    else if (v.status) v.archived = false
    if (v.archived === true) v.status = 'archive'
    if (v.archived === false && !v.status && before.status === 'archive') v.status = 'a_rechercher'
  }
  if (name === 'tasks') { syncTask(v) }
  const [row] = Object.keys(v).length ? await db.update(r.table).set(v as never).where(eq(r.table.id, id)).returning() : [before]
  if (name === 'partners') {
    if (nextFollowup !== undefined) await setFollowup(id, (nextFollowup as string) || null)
    if (v.status && v.status !== before.status) await log(id, 'statut', `${K.statusLabel(before.status)} → ${K.statusLabel(v.status as string)}`, user.name)
    const p = row as typeof before
    if (p.kind === 'entreprise' && before.kind === 'piste') await db.insert(t.tasks).values(partnerTaskRows(id))
    if ((v.amountRequested as number) > 0 || (v.inKindRequested as number) > 0) await tick(id, 'montant')
    if (typeof v.pitch === 'string' && v.pitch.trim()) await tick(id, 'argumentaire')
  }
  if (name === 'contacts' && v.isMain) await onlyMain(id, (row as unknown as { partnerId: string }).partnerId)
  if (name === 'contributions') await afterContribution(row as never, user)
  if (name === 'calendar') {
    const c = row as unknown as typeof t.calendar.$inferSelect, b = before as unknown as typeof t.calendar.$inferSelect
    if (c.type === 'relance' && c.partnerId && c.status === 'faite' && b.status !== 'faite') {
      await db.update(t.partners).set({ lastFollowupAt: today() }).where(eq(t.partners.id, c.partnerId))
      const done = await db.select({ id: t.calendar.id }).from(t.calendar).where(and(eq(t.calendar.partnerId, c.partnerId), eq(t.calendar.type, 'relance'), eq(t.calendar.status, 'faite')))
      await tick(c.partnerId, 'relance1', ...(done.length > 1 ? ['relance2'] : []))
      await log(c.partnerId, 'mail', 'Relance effectuée', user.name)
    }
  }
  return row
}
export async function deleteResource(name: string, id: string) {
  const db = await getDb(), r = resource(name)
  if (name === 'partners') {
    // Droit à l'effacement : les documents, leurs versions et leurs fichiers partent avec la fiche.
    const docs = await db.select({ id: t.documents.id }).from(t.documents).where(eq(t.documents.partnerId, id))
    for (const d of docs) await deleteDocument(d.id)
    const [p] = await db.select({ logo: t.partners.logoFileId }).from(t.partners).where(eq(t.partners.id, id))
    if (p?.logo) await db.delete(t.files).where(eq(t.files.id, p.logo))
  }
  const gone = await db.delete(r.table).where(eq(r.table.id, id)).returning({ id: r.table.id })
  if (!gone.length) throw new HttpError(404, 'Élément introuvable.')
}
export async function deleteDocument(id: string) {
  const db = await getDb()
  const [d] = await db.select().from(t.documents).where(eq(t.documents.id, id))
  if (!d) throw new HttpError(404, 'Document introuvable.')
  const vs = await db.select({ f: t.documentVersions.fileId }).from(t.documentVersions).where(eq(t.documentVersions.documentId, id))
  const fids = [...new Set([d.fileId, ...vs.map((v) => v.f)].filter((x): x is string => !!x))]
  await db.delete(t.documents).where(eq(t.documents.id, id))
  if (fids.length) await db.delete(t.files).where(inArray(t.files.id, fids))
  await db.update(t.tasks).set({ documentId: null }).where(eq(t.tasks.documentId, id))
}
export async function duplicatePartner(id: string, user: SessionUser) {
  const db = await getDb()
  const [p] = await db.select().from(t.partners).where(eq(t.partners.id, id))
  if (!p) throw new HttpError(404, 'Fiche introuvable.')
  const { id: _, createdAt, updatedAt, ...rest } = p
  const [n] = await insertPartners(db, [{ ...rest, name: `${p.name} (copie)`, logoFileId: null, status: 'a_rechercher', archived: false, firstContactAt: null, lastFollowupAt: null }])
  const cs = await db.select().from(t.contacts).where(eq(t.contacts.partnerId, id))
  if (cs.length) await db.insert(t.contacts).values(cs.map(({ id: _i, createdAt: _c, ...c }) => ({ ...c, partnerId: n.id })))
  await log(n.id, 'note', `Fiche dupliquée depuis ${p.name}`, user.name)
  return n
}

export async function loadFinance(formula?: 'samedi' | 'weekend') {
  const db = await getDb(), app = await getApp()
  const [lines, contributions, expenses, revenues, partners] = await Promise.all([
    db.select().from(t.budgetLines).orderBy(asc(t.budgetLines.position)), db.select().from(t.contributions), db.select().from(t.expenses), db.select().from(t.revenues),
    db.select({ amountRequested: t.partners.amountRequested, inKindRequested: t.partners.inKindRequested, status: t.partners.status, archived: t.partners.archived, kind: t.partners.kind }).from(t.partners),
  ])
  const base = { lines, contributions, expenses, revenues, partners, openingBalance: app.openingBalance }
  return { formula: formula ?? app.budgetFormula, current: computeFinance({ ...base, formula: formula ?? app.budgetFormula }), samedi: computeFinance({ ...base, formula: 'samedi' }), weekend: computeFinance({ ...base, formula: 'weekend' }) }
}

/** Calendrier : rendez-vous saisis et échéances déduites des tâches, paiements et dates de l'événement. */
export async function loadAgenda() {
  const db = await getDb(), ev = await getEvent()
  const [cal, ts, co, ex, ps] = await Promise.all([
    db.select().from(t.calendar).orderBy(asc(t.calendar.date), asc(t.calendar.time)), db.select().from(t.tasks).where(sql`${t.tasks.dueDate} is not null`),
    db.select().from(t.contributions).where(sql`${t.contributions.dueDate} is not null`), db.select().from(t.expenses).where(sql`${t.expenses.dueDate} is not null`),
    db.select({ id: t.partners.id, name: t.partners.name }).from(t.partners),
  ])
  const name = new Map(ps.map((p) => [p.id, p.name])), now = today()
  const items = [
    ...cal.map((c) => ({ id: c.id, source: 'calendar', type: c.type, title: c.title, date: c.date, time: c.time, location: c.location, notes: c.notes, partnerId: c.partnerId, status: c.status })),
    ...ts.map((x) => ({ id: x.id, source: 'tasks', type: 'tache', title: x.title, date: x.dueDate!, time: '', location: '', notes: x.comment, partnerId: x.partnerId, status: x.status === 'terminee' ? 'faite' : 'a_faire' })),
    ...co.map((c) => ({ id: c.id, source: 'contributions', type: 'paiement', title: `${c.kind === 'financier' ? 'Paiement attendu' : 'Prestation attendue'} : ${name.get(c.partnerId) ?? ''}`, date: c.dueDate!, time: '', location: '', notes: c.label, partnerId: c.partnerId as string | null, status: c.realized >= c.confirmed && c.confirmed > 0 ? 'faite' : 'a_faire' })),
    ...ex.map((x) => ({ id: x.id, source: 'expenses', type: 'paiement', title: `À régler : ${x.label}`, date: x.dueDate!, time: '', location: '', notes: '', partnerId: null as string | null, status: x.status === 'payee' ? 'faite' : 'a_faire' })),
  ]
  if (ev.dateDebut) for (let d = ev.dateDebut, i = 0; d <= (ev.dateFin || ev.dateDebut) && i < 15; d = addDays(d, 1), i++) items.push({ id: `event-${d}`, source: 'event', type: 'evenement', title: ev.nom, date: d, time: '', location: ev.salle, notes: '', partnerId: null, status: 'a_faire' })
  return items.map((i) => ({ ...i, partnerName: i.partnerId ? name.get(i.partnerId) ?? '' : '', late: i.status === 'a_faire' && i.date < now && i.source !== 'event' })).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
}
export type AgendaItem = Awaited<ReturnType<typeof loadAgenda>>[number]

/** Après un envoi confirmé par l'utilisateur : planifie les relances sans rien envoyer. */
export async function markSent(documentId: string, user: SessionUser) {
  const db = await getDb()
  const [d] = await db.select().from(t.documents).where(eq(t.documents.id, documentId))
  if (!d) throw new HttpError(404, 'Document introuvable.')
  if (d.sentAt) throw new HttpError(409, 'Ce document est déjà marqué comme envoyé.')
  await db.update(t.documents).set({ sentAt: new Date() }).where(eq(t.documents.id, documentId))
  if (!d.partnerId) return { followups: [] as string[] }
  const [p] = await db.select().from(t.partners).where(eq(t.partners.id, d.partnerId))
  await log(p.id, d.type === 'linkedin' ? 'linkedin' : d.type === 'lettre' ? 'courrier' : 'mail', `Envoyé : ${d.title}`, user.name, d.subject)
  const now = today()
  if (d.type === 'mail_relance1' || d.type === 'mail_relance2') {
    const [f] = await db.select().from(t.calendar).where(and(eq(t.calendar.partnerId, p.id), eq(t.calendar.type, 'relance'), eq(t.calendar.status, 'a_faire'))).orderBy(asc(t.calendar.date)).limit(1)
    if (f) await db.update(t.calendar).set({ status: 'faite' }).where(eq(t.calendar.id, f.id))
    await db.update(t.partners).set({ lastFollowupAt: now }).where(eq(t.partners.id, p.id))
    await tick(p.id, d.type === 'mail_relance1' ? 'relance1' : 'relance2')
    return { followups: [] }
  }
  if (d.type === 'mail_remerciement') { await tick(p.id, 'remerciements'); return { followups: [] } }
  if (d.type === 'mail_convention') { await tick(p.id, 'convention_envoyee'); return { followups: [] } }
  if (d.type === 'mail_bilan') { await tick(p.id, 'bilan'); return { followups: [] } }
  if (['mail_apres_rdv', 'mail_confirmation'].includes(d.type)) return { followups: [] }
  await tick(p.id, 'mail_envoye'); await advance(p.id, 'mail_envoye', user.name)
  if (p.firstContactAt) return { followups: [] }
  await db.update(t.partners).set({ firstContactAt: now }).where(eq(t.partners.id, p.id))
  const { followupDays } = await getApp()
  const dates = followupDays.map((n) => addDays(now, n))
  if (dates.length) await db.insert(t.calendar).values(dates.map((date, i) => ({ partnerId: p.id, type: 'relance', title: `Relance ${i + 1} — ${p.name} (J+${followupDays[i]})`, date, notes: `Proposée après le premier contact du ${dateFr(now)}` })))
  return { followups: dates }
}

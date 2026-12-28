import { boolean, date, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import type { FieldMeta, OfferPerk, PartnerCriterion, DocSection, ResearchResult } from '@/lib/types'

const id = () => text('id').primaryKey().$defaultFn(() => crypto.randomUUID())
const createdAt = () => timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow()
const updatedAt = () => timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow().$onUpdate(() => new Date())
const txt = (name: string) => text(name).notNull().default('')
const money = (name: string) => doublePrecision(name).notNull().default(0)

export const users = pgTable('users', {
  id: id(),
  email: text('email').notNull(),
  name: txt('name'),
  role: text('role').notNull().default('lecture'),
  passwordHash: text('password_hash').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: createdAt(),
}, (t) => [uniqueIndex('users_email').on(t.email)])

export const sessions = pgTable('sessions', {
  tokenHash: text('token_hash').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }).notNull(),
})

export const loginAttempts = pgTable('login_attempts', {
  key: text('key').primaryKey(),
  count: integer('count').notNull().default(0),
  resetAt: timestamp('reset_at', { withTimezone: true, mode: 'date' }).notNull(),
})

/** Réglages uniques : « event » (informations générales), « app » (réglages), « rights » (droits validés). */
export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: updatedAt(),
})

export const files = pgTable('files', {
  id: id(),
  name: text('name').notNull(),
  mime: text('mime').notNull(),
  size: integer('size').notNull(),
  data: text('data').notNull(), // base64
  createdAt: createdAt(),
})

export const partners = pgTable('partners', {
  id: id(),
  name: text('name').notNull(),
  kind: text('kind').notNull().default('entreprise'), // entreprise | piste
  category: txt('category'),
  sector: txt('sector'),
  groupName: txt('group_name'),
  logoFileId: text('logo_file_id'),
  siren: txt('siren'),
  website: txt('website'),
  address: txt('address'),
  postalCode: txt('postal_code'),
  city: txt('city'),
  country: txt('country'),
  phone: txt('phone'),
  email: txt('email'),
  contactPage: txt('contact_page'),
  marketingDept: txt('marketing_dept'),
  communicationDept: txt('communication_dept'),
  sponsoringDept: txt('sponsoring_dept'),
  contactSource: txt('contact_source'),
  verifiedAt: date('verified_at', { mode: 'string' }),
  sportsHistory: txt('sports_history'),
  strategy: txt('strategy'),
  relevance: txt('relevance'),
  pitch: txt('pitch'),
  partnershipType: text('partnership_type').notNull().default('financier'), // financier | nature | mixte | media | institutionnel
  request: txt('request'),
  counterparts: txt('counterparts'),
  offerId: text('offer_id'),
  amountRequested: money('amount_requested'),
  inKindRequested: money('in_kind_requested'),
  priority: text('priority').notNull().default('moyenne'),
  status: text('status').notNull().default('a_rechercher'),
  position: doublePrecision('position').notNull().default(0),
  owner: txt('owner'),
  nextAction: txt('next_action'),
  firstContactAt: date('first_contact_at', { mode: 'string' }),
  lastFollowupAt: date('last_followup_at', { mode: 'string' }),
  notes: txt('notes'),
  meta: jsonb('meta').$type<Record<string, FieldMeta>>().notNull().default({}),
  score: jsonb('score').$type<PartnerCriterion[]>(),
  archived: boolean('archived').notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('partners_status').on(t.status)])

const partnerRef = () => text('partner_id').references(() => partners.id, { onDelete: 'cascade' })

export const contacts = pgTable('contacts', {
  id: id(),
  partnerId: partnerRef().notNull(),
  firstName: txt('first_name'),
  lastName: txt('last_name'),
  role: txt('role'),
  email: txt('email'),
  phone: txt('phone'),
  linkedin: txt('linkedin'),
  isMain: boolean('is_main').notNull().default(false),
  source: txt('source'),
  status: text('status').notNull().default('manuel'),
  createdAt: createdAt(),
}, (t) => [index('contacts_partner').on(t.partnerId)])

export const interactions = pgTable('interactions', {
  id: id(),
  partnerId: partnerRef().notNull(),
  type: text('type').notNull().default('note'),
  title: txt('title'),
  content: txt('content'),
  author: txt('author'),
  createdAt: createdAt(),
}, (t) => [index('interactions_partner').on(t.partnerId)])

/** Tâches des checklists : partnerId renseigné = checklist partenaire, sinon checklist globale. */
export const tasks = pgTable('tasks', {
  id: id(),
  partnerId: partnerRef(),
  stepKey: txt('step_key'),
  title: text('title').notNull(),
  category: txt('category'),
  financialOnly: boolean('financial_only').notNull().default(false),
  assignee: txt('assignee'),
  dueDate: date('due_date', { mode: 'string' }),
  priority: text('priority').notNull().default('moyenne'),
  status: text('status').notNull().default('a_faire'), // a_faire | en_cours | bloquee | terminee
  progress: integer('progress').notNull().default(0),
  comment: txt('comment'),
  documentId: text('document_id'),
  position: integer('position').notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('tasks_partner').on(t.partnerId)])

export const budgetLines = pgTable('budget_lines', {
  id: id(),
  key: txt('key'),
  label: text('label').notNull(),
  saturday: money('saturday'),
  weekend: money('weekend'),
  toComplete: boolean('to_complete').notNull().default(false),
  notes: txt('notes'),
  position: integer('position').notNull().default(0),
})

export const expenses = pgTable('expenses', {
  id: id(),
  budgetLineId: text('budget_line_id').references(() => budgetLines.id, { onDelete: 'set null' }),
  label: text('label').notNull(),
  amount: money('amount'),
  status: text('status').notNull().default('engagee'), // engagee | payee
  date: date('date', { mode: 'string' }),
  dueDate: date('due_date', { mode: 'string' }),
  documentId: text('document_id'),
  createdAt: createdAt(),
})

/** Seule source de vérité des montants confirmés, encaissés et réalisés. */
export const contributions = pgTable('contributions', {
  id: id(),
  partnerId: partnerRef().notNull(),
  kind: text('kind').notNull(), // financier | nature
  label: txt('label'),
  confirmed: money('confirmed'),
  realized: money('realized'), // encaissé (financier) ou économie réalisée (nature)
  budgetLineId: text('budget_line_id').references(() => budgetLines.id, { onDelete: 'set null' }),
  dueDate: date('due_date', { mode: 'string' }),
  notes: txt('notes'),
  createdAt: createdAt(),
}, (t) => [index('contributions_partner').on(t.partnerId)])

export const revenues = pgTable('revenues', {
  id: id(),
  type: text('type').notNull().default('billetterie'), // billetterie | gala | autre
  label: text('label').notNull(),
  expected: money('expected'),
  received: money('received'),
  date: date('date', { mode: 'string' }),
})

export const offers = pgTable('offers', {
  id: id(),
  name: text('name').notNull(),
  kind: text('kind').notNull().default('financier'),
  price: money('price'),
  maxPartners: integer('max_partners').notNull().default(0), // 0 = illimité
  perks: jsonb('perks').$type<OfferPerk[]>().notNull().default([]),
  sectorExclusivity: boolean('sector_exclusivity').notNull().default(false),
  invitations: integer('invitations').notNull().default(0),
  visibility: txt('visibility'),
  stand: txt('stand'),
  supports: txt('supports'),
  conditions: txt('conditions'),
  position: integer('position').notNull().default(0),
})

export const calendar = pgTable('calendar', {
  id: id(),
  partnerId: partnerRef(),
  type: text('type').notNull().default('rendez_vous'), // rendez_vous | relance | contrat | paiement | reservation | tache | autre
  title: text('title').notNull(),
  date: date('date', { mode: 'string' }).notNull(),
  time: txt('time'),
  location: txt('location'),
  notes: txt('notes'),
  status: text('status').notNull().default('a_faire'), // a_faire | faite | annulee
  createdAt: createdAt(),
}, (t) => [index('calendar_date').on(t.date), index('calendar_partner').on(t.partnerId)])

export const documents = pgTable('documents', {
  id: id(),
  partnerId: text('partner_id').references(() => partners.id, { onDelete: 'set null' }),
  folder: text('folder').notNull(),
  type: txt('type'), // type de document généré ; vide pour un import
  title: text('title').notNull(),
  subject: txt('subject'),
  tone: txt('tone'),
  sections: jsonb('sections').$type<DocSection[]>(),
  fileId: text('file_id'),
  version: integer('version').notNull().default(1),
  generatedBy: txt('generated_by'), // ia | regles | manuel | import
  sentAt: timestamp('sent_at', { withTimezone: true, mode: 'date' }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [index('documents_partner').on(t.partnerId)])

export const documentVersions = pgTable('document_versions', {
  id: id(),
  documentId: text('document_id').notNull().references(() => documents.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  subject: txt('subject'),
  sections: jsonb('sections').$type<DocSection[]>(),
  fileId: text('file_id'),
  author: txt('author'),
  reason: txt('reason'),
  createdAt: createdAt(),
}, (t) => [index('versions_document').on(t.documentId)])

export const templates = pgTable('templates', {
  id: id(),
  name: text('name').notNull(),
  subject: txt('subject'),
  body: txt('body'),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const researches = pgTable('researches', {
  id: id(),
  partnerId: partnerRef(),
  cacheKey: text('cache_key').notNull(),
  provider: text('provider').notNull(),
  result: jsonb('result').$type<ResearchResult>().notNull(),
  status: text('status').notNull().default('en_attente'), // en_attente | validee | rejetee
  createdAt: createdAt(),
}, (t) => [index('researches_key').on(t.cacheKey), index('researches_partner').on(t.partnerId)])

export const aiUsage = pgTable('ai_usage', {
  id: id(),
  action: text('action').notNull(),
  model: text('model').notNull(),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  searches: integer('searches').notNull().default(0),
  costUsd: doublePrecision('cost_usd').notNull().default(0),
  userName: txt('user_name'),
  createdAt: createdAt(),
})

export const scenarios = pgTable('scenarios', {
  id: id(),
  name: text('name').notNull(),
  input: jsonb('input').notNull(),
  createdAt: createdAt(),
})

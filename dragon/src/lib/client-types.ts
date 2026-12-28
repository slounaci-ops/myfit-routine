import type { PartnerView, AgendaItem, loadFinance } from '@/server/resources'
import type * as t from '@/server/schema'
type J<T> = { [K in keyof T]: T[K] extends Date ? string : T[K] extends Date | null ? string | null : T[K] }
export type Partner = J<PartnerView>
export type Contact = J<typeof t.contacts.$inferSelect>
export type Interaction = J<typeof t.interactions.$inferSelect>
export type Task = J<typeof t.tasks.$inferSelect>
export type Contribution = J<typeof t.contributions.$inferSelect>
export type BudgetLine = typeof t.budgetLines.$inferSelect
export type Expense = J<typeof t.expenses.$inferSelect>
export type Revenue = typeof t.revenues.$inferSelect
export type Offer = typeof t.offers.$inferSelect
export type CalendarRow = J<typeof t.calendar.$inferSelect>
export type Doc = J<typeof t.documents.$inferSelect>
export type DocListItem = Omit<Doc, 'sections'> & { partnerName: string | null }
export type DocVersion = J<typeof t.documentVersions.$inferSelect>
export type Template = J<typeof t.templates.$inferSelect>
export type Research = J<typeof t.researches.$inferSelect> & { cached?: boolean }
export type Scenario = J<typeof t.scenarios.$inferSelect>
export type Agenda = AgendaItem
export type FinanceData = Awaited<ReturnType<typeof loadFinance>>
export type Status = { user: { id: string; name: string; email: string; role: string }; ai: boolean; search: string; embeddedDb: boolean; spend: number; budget: number; maxUploadMb: number; models: [string, string][] }
export type PartnerDetail = { partner: Partner; contacts: Contact[]; interactions: Interaction[]; tasks: Task[]; contributions: Contribution[]; calendar: CalendarRow[]; documents: Doc[]; pendingResearch: Research | null }

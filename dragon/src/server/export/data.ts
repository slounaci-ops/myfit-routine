import ExcelJS from 'exceljs'
import Papa from 'papaparse'
import { getTableColumns } from 'drizzle-orm'
import { getDb, insertPartners } from '../db'
import * as t from '../schema'
import { HttpError } from '../auth'
import { loadFinance, loadPartners } from '../resources'
import * as K from '@/lib/constants'
import { findDuplicates } from '@/lib/companies'

// Neutralise les formules à l'ouverture dans un tableur (injection CSV), sans toucher aux numéros de téléphone.
const guard = (v: unknown) => (typeof v === 'string' && (/^[=@\t\r]/.test(v) || (/^[+-]/.test(v) && !/^[+-][\d\s().]+$/.test(v))) ? `'${v}` : v)
const COLS = [['name', 'Entreprise', 30], ['category', 'Catégorie', 28], ['sector', 'Secteur', 24], ['groupName', 'Groupe', 22], ['status', 'Statut', 22], ['priority', 'Priorité', 10], ['scoreTotal', 'Score', 8], ['progress', 'Avancement (%)', 14], ['website', 'Site internet', 28], ['address', 'Adresse', 30], ['postalCode', 'Code postal', 11], ['city', 'Ville', 18], ['country', 'Pays', 12], ['phone', 'Téléphone', 18], ['email', 'Email', 28], ['partnershipType', 'Type de partenariat', 18], ['amountRequested', 'Montant demandé (€)', 18], ['inKindRequested', 'Nature demandée (€)', 18], ['cashConfirmed', 'Financier confirmé (€)', 20], ['cashReceived', 'Financier encaissé (€)', 20], ['inKindConfirmed', 'Nature confirmée (€)', 20], ['inKindRealized', 'Économie réalisée (€)', 20], ['owner', 'Responsable', 18], ['firstContactAt', 'Premier contact', 14], ['lastFollowupAt', 'Dernière relance', 14], ['nextFollowup', 'Prochaine relance', 14], ['notes', 'Notes', 40]] as const
async function partnerRows() {
  return (await loadPartners()).map((p) => ({ ...p, category: K.categoryLabel(p.category), status: K.statusLabel(p.status), priority: K.label(K.PRIORITIES, p.priority), partnershipType: K.label(K.PARTNERSHIP_TYPES, p.partnershipType) }))
}
export async function exportCsv() {
  const rows = await partnerRows()
  return Buffer.from('\ufeff' + Papa.unparse({ fields: COLS.map((c) => c[1]), data: rows.map((r) => COLS.map(([k]) => guard(r[k]) ?? '')) }, { delimiter: ';', newline: '\r\n' }), 'utf8')
}
export async function exportXlsx() {
  const db = await getDb(), wb = new ExcelJS.Workbook(), partners = await partnerRows(), nameOf = new Map(partners.map((p) => [p.id, p.name]))
  const sheet = (title: string, cols: [string, string, number][], rows: Record<string, unknown>[]) => {
    const ws = wb.addWorksheet(title, { views: [{ state: 'frozen', ySplit: 1 }] })
    ws.columns = cols.map(([key, header, width]) => ({ key, header, width }))
    rows.forEach((r) => ws.addRow(Object.fromEntries(cols.map(([k]) => [k, guard(r[k] instanceof Date ? (r[k] as Date).toISOString().slice(0, 10) : r[k])]))))
    ws.getRow(1).eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF16161A' } } })
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: cols.length } }
    cols.forEach(([, h], i) => { if (h.includes('(€)')) ws.getColumn(i + 1).numFmt = '#,##0.00 "€"' })
  }
  sheet('Partenaires', COLS.map((c) => [...c] as [string, string, number]), partners)
  sheet('Contacts', [['p', 'Entreprise', 28], ['firstName', 'Prénom', 16], ['lastName', 'Nom', 18], ['role', 'Fonction', 26], ['email', 'Email', 28], ['phone', 'Téléphone', 18], ['linkedin', 'LinkedIn', 32], ['source', 'Source', 32]], (await db.select().from(t.contacts)).map((c) => ({ ...c, p: nameOf.get(c.partnerId) })))
  const f = await loadFinance(), W = new Map(f.weekend.lines.map((l) => [l.id, l]))
  sheet('Budget', [['label', 'Poste', 32], ['s', 'Samedi (€)', 14], ['sn', 'Samedi : pris en charge (€)', 24], ['w', 'Week-end (€)', 14], ['wn', 'Week-end : pris en charge (€)', 24], ['committed', 'Engagé (€)', 14], ['paid', 'Payé (€)', 14]], f.samedi.lines.map((l) => ({ label: l.label, s: l.budget, sn: l.covered, w: W.get(l.id)!.budget, wn: W.get(l.id)!.covered, committed: l.committed, paid: l.paid })))
  const lineOf = new Map(f.weekend.lines.map((l) => [l.id, l.label]))
  sheet('Contributions', [['p', 'Entreprise', 28], ['kind', 'Type', 12], ['label', 'Description', 34], ['confirmed', 'Confirmé (€)', 14], ['realized', 'Encaissé ou réalisé (€)', 22], ['line', 'Poste réduit', 24], ['dueDate', 'Échéance', 12]], (await db.select().from(t.contributions)).map((c) => ({ ...c, p: nameOf.get(c.partnerId), kind: c.kind === 'nature' ? 'En nature' : 'Financier', line: c.budgetLineId ? lineOf.get(c.budgetLineId) : '' })))
  sheet('Dépenses', [['label', 'Dépense', 34], ['line', 'Poste', 24], ['amount', 'Montant (€)', 14], ['s', 'Statut', 12], ['date', 'Date', 12]], (await db.select().from(t.expenses)).map((e) => ({ ...e, line: e.budgetLineId ? lineOf.get(e.budgetLineId) : '', s: e.status === 'payee' ? 'Payée' : 'Engagée' })))
  sheet('Recettes', [['label', 'Recette', 34], ['type', 'Type', 14], ['expected', 'Prévu (€)', 14], ['received', 'Encaissé (€)', 14]], await db.select().from(t.revenues))
  sheet('Tâches', [['p', 'Entreprise ou événement', 30], ['category', 'Catégorie', 30], ['title', 'Tâche', 44], ['assignee', 'Responsable', 18], ['dueDate', 'Échéance', 12], ['s', 'Statut', 12], ['progress', 'Avancement (%)', 14]], (await db.select().from(t.tasks)).map((x) => ({ ...x, p: x.partnerId ? nameOf.get(x.partnerId) : 'Événement', s: K.label(K.TASK_STATUSES, x.status) })))
  return Buffer.from(await wb.xlsx.writeBuffer())
}

/* ---------- Import de prospects ---------- */
export const IMPORT_FIELDS = [['name', 'Entreprise'], ['category', 'Catégorie'], ['sector', 'Secteur'], ['website', 'Site internet'], ['address', 'Adresse'], ['postalCode', 'Code postal'], ['city', 'Ville'], ['country', 'Pays'], ['phone', 'Téléphone'], ['email', 'Email'], ['amountRequested', 'Montant demandé'], ['notes', 'Notes'], ['contactFirstName', 'Prénom du contact'], ['contactLastName', 'Nom du contact'], ['contactRole', 'Fonction du contact'], ['contactEmail', 'Email du contact']] as const
const GUESS: [RegExp, string][] = [[/pr[ée]nom/i, 'contactFirstName'], [/nom.*(contact|interlocuteur)/i, 'contactLastName'], [/fonction|poste/i, 'contactRole'], [/(mail|courriel).*contact/i, 'contactEmail'], [/^(nom|entreprise|soci[ée]t[ée]|raison|partenaire|prospect|name|company)/i, 'name'], [/cat[ée]gorie/i, 'category'], [/secteur|activit/i, 'sector'], [/site|web|url/i, 'website'], [/code.?postal|^cp$/i, 'postalCode'], [/adresse(?!.*mail)/i, 'address'], [/ville|commune/i, 'city'], [/pays/i, 'country'], [/t[ée]l|phone/i, 'phone'], [/mail|courriel/i, 'email'], [/montant|budget/i, 'amountRequested'], [/note|comment|remarque/i, 'notes']]
export async function parseImport(name: string, buf: Buffer) {
  let rows: string[][]
  if (/\.xlsx$/i.test(name)) {
    const wb = new ExcelJS.Workbook()
    try { await wb.xlsx.load(buf as never) } catch { throw new HttpError(400, 'Fichier Excel illisible. Enregistrez-le au format .xlsx ou .csv.') }
    rows = []
    wb.worksheets[0]?.eachRow((r) => { if (rows.length < 5001) rows.push(Array.from({ length: Math.max(0, r.cellCount) }, (_, i) => r.getCell(i + 1).text?.trim() ?? '')) })
  } else if (/\.(csv|txt)$/i.test(name)) {
    let s = new TextDecoder('utf-8').decode(buf)
    if (s.includes('\ufffd')) s = new TextDecoder('windows-1252').decode(buf)
    rows = Papa.parse<string[]>(s.replace(/^\ufeff/, ''), { skipEmptyLines: 'greedy' }).data.slice(0, 5001).map((r) => r.map((c) => c.trim()))
  } else throw new HttpError(400, 'Format non pris en charge. Importez un fichier .xlsx ou .csv.')
  if (rows.length < 2) throw new HttpError(400, 'Le fichier doit contenir une ligne de titres et au moins une ligne de données.')
  const headers = rows[0], used = new Set<string>()
  const mapping = headers.map((h) => { const g = GUESS.find(([rx, f]) => rx.test(h) && !used.has(f))?.[1] ?? ''; if (g) used.add(g); return g })
  return { headers, mapping, rows: rows.slice(1) }
}
export async function commitImport(rows: Record<string, string>[], opts: { category: string; skipDuplicates: boolean }) {
  const db = await getDb(), known: { id: string; name: string; website: string }[] = await db.select({ id: t.partners.id, name: t.partners.name, website: t.partners.website }).from(t.partners)
  const skipped: string[] = []; let created = 0
  await db.transaction(async (tx) => {
    for (const r of rows) {
      const name = (r.name ?? '').trim().slice(0, 400)
      if (!name) continue
      if (opts.skipDuplicates && findDuplicates({ name, website: r.website }, known).length) { skipped.push(name); continue }
      const cat = K.CATEGORIES.find(([k, l]) => k === r.category || l.toLowerCase() === (r.category ?? '').toLowerCase())?.[0] ?? opts.category
      const v: Record<string, unknown> = { name, category: cat, amountRequested: Math.max(0, Number((r.amountRequested ?? '').replace(/[^\d,.]/g, '').replace(',', '.')) || 0) }
      const meta: Record<string, { status: 'manuel' }> = {}
      for (const k of ['sector', 'website', 'address', 'postalCode', 'city', 'country', 'phone', 'email', 'notes']) if (r[k]) { v[k] = r[k].slice(0, 5000); if (k !== 'notes') meta[k] = { status: 'manuel' } }
      if (v.website && !/^https?:\/\//i.test(v.website as string)) v.website = `https://${(v.website as string).replace(/^[a-z]+:/i, '')}`
      const [p] = await insertPartners(tx, [{ ...v, name, meta }])
      known.push({ id: p.id, name, website: (v.website as string) ?? '' }); created++
      if (r.contactLastName || r.contactEmail) await tx.insert(t.contacts).values({ partnerId: p.id, firstName: r.contactFirstName ?? '', lastName: r.contactLastName ?? '', role: r.contactRole ?? '', email: r.contactEmail ?? '', isMain: true, source: 'Import' })
    }
  })
  return { created, skipped }
}

/* ---------- Sauvegarde et restauration ---------- */
const BACKUP = { settings: t.settings, files: t.files, partners: t.partners, contacts: t.contacts, interactions: t.interactions, tasks: t.tasks, budgetLines: t.budgetLines, expenses: t.expenses, contributions: t.contributions, revenues: t.revenues, offers: t.offers, calendar: t.calendar, documents: t.documents, documentVersions: t.documentVersions, templates: t.templates, researches: t.researches, scenarios: t.scenarios }
export async function backup() {
  const db = await getDb(), data: Record<string, unknown[]> = {}
  for (const [k, table] of Object.entries(BACKUP)) data[k] = await db.select().from(table as typeof t.partners)
  return { application: 'dragon-experience', version: 1, date: new Date().toISOString(), data }
}
export async function restore(raw: unknown) {
  const b = raw as { application?: string; version?: number; data?: Record<string, Record<string, unknown>[]> }
  if (b?.application !== 'dragon-experience' || b.version !== 1 || !b.data || !Array.isArray(b.data.partners) || !Array.isArray(b.data.settings)) throw new HttpError(400, 'Ce fichier n’est pas une sauvegarde de l’application.')
  const db = await getDb(), entries = Object.entries(BACKUP)
  try {
    await db.transaction(async (tx) => {
      for (const [, table] of [...entries].reverse()) await tx.delete(table as typeof t.partners)
      for (const [k, table] of entries) {
        const cols = getTableColumns(table as typeof t.partners) as unknown as Record<string, { dataType: string }>
        const rows = (b.data![k] ?? []).map((r) => Object.fromEntries(Object.entries(r).filter(([c]) => c in cols).map(([c, v]) => [c, cols[c].dataType === 'date' && v ? new Date(v as string) : v])))
        for (let i = 0; i < rows.length; i += 200) await tx.insert(table as typeof t.partners).values(rows.slice(i, i + 200) as never)
      }
    })
  } catch (e) { console.error(e); throw new HttpError(400, 'La sauvegarde est incomplète ou endommagée. Aucune donnée n’a été modifiée.') }
  return { partners: b.data.partners.length }
}

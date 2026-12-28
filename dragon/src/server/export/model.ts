import { eq, inArray } from 'drizzle-orm'
import { getDb } from '../db'
import * as t from '../schema'
import { HttpError } from '../auth'
import { getEvent } from '../resources'
import { eventDate } from '@/lib/event'
import { toPlain } from '@/lib/richtext'
import { isMailType } from '@/lib/constants'
import type { DocSection } from '@/lib/types'

export type Img = { data: Buffer; mime: string } | null
export type ExportDoc = { title: string; type: string; subject: string; sections: DocSection[]; partner: string; eventName: string; when: string; place: string; organizer: string; contactLine: string; logoEvent: Img; logoOrg: Img; logoPartner: Img; signature: Img; unconfirmed: boolean }
export async function loadExport(id: string): Promise<ExportDoc> {
  const db = await getDb()
  const [d] = await db.select().from(t.documents).where(eq(t.documents.id, id))
  if (!d?.sections) throw new HttpError(404, 'Document introuvable ou non exportable.')
  const [p] = d.partnerId ? await db.select().from(t.partners).where(eq(t.partners.id, d.partnerId)) : []
  const e = await getEvent()
  const ids = [e.logoEvenementId, e.logoStructureId, p?.logoFileId, e.signatureId].filter((x): x is string => !!x)
  const fs = ids.length ? await db.select().from(t.files).where(inArray(t.files.id, ids)) : []
  const img = (i?: string | null): Img => { const f = fs.find((x) => x.id === i); return f && /png|jpe?g/.test(f.mime) ? { data: Buffer.from(f.data, 'base64'), mime: f.mime } : null }
  return {
    title: d.title, type: d.type, subject: d.subject, sections: d.sections, partner: p?.name ?? '', eventName: e.nom, when: eventDate(e), place: `${e.ville}, ${e.region}`,
    organizer: e.structure, contactLine: [e.structure, e.email, e.telephone, e.site].filter(Boolean).join('  ·  '),
    logoEvent: img(e.logoEvenementId), logoOrg: img(e.logoStructureId), logoPartner: img(p?.logoFileId), signature: img(e.signatureId), unconfirmed: e.confirmation !== 'confirme',
  }
}
export const SIGNED = (type: string) => ['lettre', 'convention', 'dossier'].includes(type)
export const fileBase = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120)
export function toText(d: ExportDoc) {
  if (isMailType(d.type) || d.type === 'linkedin') return `${d.subject ? `Objet : ${d.subject}\n\n` : ''}${d.sections.map((s) => toPlain(s.content)).join('\n\n')}\n`
  return `${d.title.toUpperCase()}\n\n${d.sections.map((s) => (d.sections.length > 1 ? `${s.title.toUpperCase()}\n\n` : '') + toPlain(s.content)).join('\n\n\n')}\n`
}

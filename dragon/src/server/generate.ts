import { and, desc, eq } from 'drizzle-orm'
import { getDb } from './db'
import * as t from './schema'
import { HttpError, type SessionUser } from './auth'
import { advance, getEvent, getRights, log, tick } from './resources'
import { aiEnabled, arr, askJson, obj, str } from './ai'
import { DOC_TYPES, RIGHTS, TONES, docTypeLabel, isMailType, label, type DocType } from '@/lib/constants'
import { applyVars, checkDocument, mergeVars, perkText, type GenContext } from '@/lib/merge'
import { counterpartsFor, generateByRules, pitchFor, requestFor } from '@/lib/generator'
import { angleFor } from '@/lib/sectors'
import { eventDate } from '@/lib/event'
import { inventedValues } from '@/lib/facts'
import type { DocSection } from '@/lib/types'

export async function context(partnerId: string, contactId?: string): Promise<GenContext> {
  const db = await getDb()
  const [partner] = await db.select().from(t.partners).where(eq(t.partners.id, partnerId))
  if (!partner) throw new HttpError(404, 'Fiche partenaire introuvable.')
  if (partner.kind === 'piste') throw new HttpError(400, `« ${partner.name} » est une piste de recherche, pas une entreprise : aucun document ne peut lui être adressé.`)
  const cs = await db.select().from(t.contacts).where(eq(t.contacts.partnerId, partnerId)).orderBy(desc(t.contacts.isMain), t.contacts.createdAt)
  const [offer] = partner.offerId ? await db.select().from(t.offers).where(eq(t.offers.id, partner.offerId)) : []
  return { event: await getEvent(), rights: await getRights(), partner, contact: (contactId ? cs.find((c) => c.id === contactId) : cs[0]) ?? null, offer: offer ?? null }
}
const fullText = (d: { subject: string; sections: DocSection[] | null }) => [d.subject, ...(d.sections ?? []).map((s) => `${s.title}\n${s.content}`)].join('\n')

/** Données factuelles transmises à l'IA : les informations non vérifiées y sont signalées comme telles. */
function brief(c: GenContext) {
  const p = c.partner, st = (f: string) => ({ verifiee: 'vérifié', manuel: 'saisi par l’organisateur', a_confirmer: 'À CONFIRMER, ne pas affirmer', non_trouvee: 'inconnu' })[p.meta[f]?.status ?? 'a_confirmer']
  return JSON.stringify({
    evenement: { nom: c.event.nom, date: eventDate(c.event), ville: c.event.ville, region: c.event.region, salle: c.event.salle, presentation: c.event.presentation, machida: c.event.presentationMachida, programme: c.event.programme, objectifs: c.event.objectifs, zone: c.event.zone, participants_prevus: c.event.participants || 'non communiqué', spectateurs_prevus: c.event.spectateurs || 'non communiqué', venue_confirmee: c.event.confirmation === 'confirme' },
    entreprise: { nom: p.name, secteur: p.sector, ville: p.city, historique_sportif: p.sportsHistory && `${p.sportsHistory} [${st('sportsHistory')}]`, strategie: p.strategy && `${p.strategy} [${st('strategy')}]`, pertinence: p.relevance, argumentaire_saisi: p.pitch, notes_internes_ne_pas_citer: p.notes },
    partenariat: { type: p.partnershipType, demande: requestFor(c), montant_financier: p.amountRequested || null, valeur_en_nature: p.inKindRequested || null, contreparties_autorisees: counterpartsFor(c), offre: c.offer && { ...c.offer, perks: c.offer.perks.map((x) => perkText(x, c.rights)) } },
    destinataire: c.contact && { prenom: c.contact.firstName, nom: c.contact.lastName, fonction: c.contact.role },
    organisateur: mergeVars(c), angle_sectoriel: angleFor(p).reasons, droits_non_valides: RIGHTS.filter(([k]) => !c.rights[k]).map(([, l]) => l),
  })
}
const SYSTEM = `Tu es directeur du développement d'un organisateur d'événements sportifs. Tu rédiges en français des documents de sponsoring professionnels, précis et convaincants, propres à chaque entreprise.

Règles absolues :
- Utilise uniquement les données fournies. N'invente aucun chiffre, montant, pourcentage, nom, coordonnée, partenariat passé, retombée ou statistique. Une donnée absente s'écrit « [À compléter : …] » ou ne figure pas.
- Une information marquée « À CONFIRMER » ne doit jamais être présentée comme un fait.
- Tant que venue_confirmee est faux, la venue de Lyoto Machida et les dates sont présentées au conditionnel ou « sous réserve de contractualisation ».
- Ne promets aucun élément de droits_non_valides. Si tu en évoques un, ajoute « sous réserve de validation des droits » dans la même phrase.
- Les contreparties se limitent à contreparties_autorisees et à l'offre.
- Ne cite jamais les notes internes ni la stratégie prêtée à l'entreprise comme si tu la connaissais de l'intérieur.

Style : phrases courtes, concrètes, sans superlatifs creux ni formules toutes faites. Mise en forme permise : paragraphes, « ### Sous-titre », listes « - », tableaux « | colonne | colonne | », **gras** ponctuel. Aucune autre syntaxe.`

/** Sections factuelles conservées telles quelles : l'IA ne réécrit ni la couverture, ni le programme, ni les coordonnées. */
const FIXED = ['couverture', 'programme', 'contact', 'avertissement', 'parties', 'droits', 'signature', 'identite']
type Made = { subject: string; sections: DocSection[]; by: 'ia' | 'regles'; warnings: string[] }

export async function compose(type: DocType, c: GenContext, tone: string, user: SessionUser, o: { sectionKey?: string; instruction?: string; previous?: DocSection[] } = {}): Promise<Made> {
  const base = generateByRules(type, c, tone)
  if (!aiEnabled()) return { ...base, by: 'regles', warnings: [] }
  const targets = o.sectionKey ? base.sections.filter((s) => s.key === o.sectionKey) : base.sections.filter((s) => !FIXED.includes(s.key))
  if (!targets.length) return { ...base, by: 'regles', warnings: [] }
  const data = brief(c)
  const size = type === 'dossier' ? 'Chaque section compte 150 à 260 mots, tableaux compris. Le dossier complet doit tenir en 8 à 12 pages.' : type === 'linkedin' ? '600 caractères au maximum.' : isMailType(type) ? '120 à 220 mots. Garde la formule d’appel, la formule de politesse et le bloc de signature de la base.' : 'Reste proche de la longueur de la base.'
  const r = await askJson<{ subject: string; sections: { key: string; content: string }[] }>({
    action: `rédaction : ${docTypeLabel(type)}`, user: user.name, system: SYSTEM, maxTokens: 32000,
    schema: obj({ subject: str, sections: arr(obj({ key: { type: 'string', enum: targets.map((s) => s.key) }, content: str })) }),
    messages: [{ role: 'user', content: `Document : ${docTypeLabel(type)}\nTon : ${label(TONES, tone)}\n${size}\n\n<donnees>\n${data}\n</donnees>\n\n<base>\n${JSON.stringify({ subject: base.subject, sections: targets.map(({ key, title, content }) => ({ key, title, content })) })}\n</base>\n${o.previous ? `\n<version_precedente>\n${JSON.stringify(o.previous.filter((s) => targets.some((x) => x.key === s.key)).map(({ key, content }) => ({ key, content })))}\n</version_precedente>\nPropose une rédaction nettement différente de la version précédente.\n` : ''}${o.instruction ? `\nConsigne de l'organisateur : ${o.instruction}\n` : ''}\nLa base contient les faits et la structure attendus : réécris chaque section pour cette entreprise précise, sans répéter son titre. Renvoie toutes les clés de la base.${isMailType(type) ? ' "subject" est l’objet du mail.' : ' "subject" reste vide.'}` }],
  })
  const sections = base.sections.map((s) => { const n = r.sections.find((x) => x.key === s.key); return n?.content.trim() ? { ...s, content: applyVars(n.content.trim(), mergeVars(c)) } : s })
  const written = sections.filter((s) => targets.some((x) => x.key === s.key)).map((s) => s.content).join('\n')
  const invented = inventedValues(`${r.subject}\n${written}`, `${data}\n${JSON.stringify(base)}\n${o.instruction ?? ''}`)
  return { subject: isMailType(type) ? r.subject || base.subject : '', sections, by: 'ia', warnings: invented.map((x) => `Valeur absente de vos données, à vérifier : ${x}`) }
}

export function docWarnings(d: { subject: string; sections: DocSection[] | null }, c: { rights: Record<string, boolean>; event: { confirmation: string } }) {
  return checkDocument(fullText(d), c.rights, c.event.confirmation === 'confirme')
}
export async function generateDocument(i: { partnerId: string; type: string; tone?: string; contactId?: string; templateId?: string }, user: SessionUser) {
  const db = await getDb(), c = await context(i.partnerId, i.contactId), tone = TONES.some(([k]) => k === i.tone) ? i.tone! : 'professionnel'
  let made: Made, type = i.type, folder = 'mails', name: string
  if (i.templateId) {
    const [m] = await db.select().from(t.templates).where(eq(t.templates.id, i.templateId))
    if (!m) throw new HttpError(404, 'Modèle introuvable.')
    const v = mergeVars(c, { contreparties: counterpartsFor(c).join(' ; '), argumentaire: pitchFor(c) })
    made = { subject: applyVars(m.subject, v), sections: [{ key: 'corps', title: m.name, content: applyVars(m.body, v) }], by: 'regles', warnings: [] }
    type = 'modele'; name = m.name
  } else {
    const def = DOC_TYPES.find(([k]) => k === i.type)
    if (!def) throw new HttpError(400, 'Type de document inconnu.')
    made = await compose(def[0], c, tone, user); folder = def[2]; name = def[1]
  }
  // Même entreprise, même type, jamais envoyé : nouvelle version du même document.
  const [old] = i.templateId ? [] : await db.select().from(t.documents).where(and(eq(t.documents.partnerId, i.partnerId), eq(t.documents.type, type))).orderBy(desc(t.documents.updatedAt)).limit(1)
  let doc: typeof t.documents.$inferSelect
  if (old && !old.sentAt) doc = await saveVersion(old.id, { subject: made.subject, sections: made.sections }, user, 'Nouvelle génération', { tone, generatedBy: made.by })
  else {
    ;[doc] = await db.insert(t.documents).values({ partnerId: i.partnerId, folder, type, title: `${name} — ${c.partner.name}`, subject: made.subject, tone, sections: made.sections, generatedBy: made.by }).returning()
    await db.insert(t.documentVersions).values({ documentId: doc.id, version: 1, subject: made.subject, sections: made.sections, author: user.name, reason: 'Génération initiale' })
  }
  if (type === 'dossier') { await tick(i.partnerId, 'dossier', 'argumentaire'); await advance(i.partnerId, 'dossier_prepare', user.name) }
  else if (isMailType(type)) await tick(i.partnerId, 'mail_redige')
  await log(i.partnerId, 'document', `${doc.title} (version ${doc.version})`, user.name)
  return { ...doc, warnings: [...docWarnings(doc, c), ...made.warnings] }
}
export async function saveVersion(id: string, v: { subject?: string; sections?: DocSection[]; title?: string }, user: SessionUser, reason: string, extra: { tone?: string; generatedBy?: string } = {}) {
  const db = await getDb()
  return db.transaction(async (tx) => {
    const [d] = await tx.select().from(t.documents).where(eq(t.documents.id, id)).for('update')
    if (!d) throw new HttpError(404, 'Document introuvable.')
    const next = { subject: v.subject ?? d.subject, sections: v.sections ?? d.sections, version: d.version + 1 }
    const [n] = await tx.update(t.documents).set({ ...next, ...extra, ...(v.title ? { title: v.title } : {}) }).where(eq(t.documents.id, id)).returning()
    await tx.insert(t.documentVersions).values({ documentId: id, ...next, fileId: d.fileId, author: user.name, reason })
    return n
  })
}
export async function regenerateSection(id: string, key: string, instruction: string, user: SessionUser) {
  const db = await getDb()
  const [d] = await db.select().from(t.documents).where(eq(t.documents.id, id))
  if (!d?.partnerId || !d.sections) throw new HttpError(400, 'Ce document ne peut pas être régénéré.')
  if (d.type === 'modele') throw new HttpError(400, 'Un document issu d’un modèle personnel se régénère depuis la page de génération.')
  const c = await context(d.partnerId)
  const made = await compose(d.type as DocType, c, d.tone, user, { sectionKey: key, instruction, previous: d.sections })
  const fresh = made.sections.find((s) => s.key === key)
  if (!fresh) throw new HttpError(404, 'Section introuvable.')
  const doc = await saveVersion(id, { sections: d.sections.map((s) => (s.key === key ? { ...s, content: fresh.content } : s)) }, user, `Section régénérée : ${fresh.title}`)
  return { ...doc, warnings: [...docWarnings(doc, c), ...made.warnings], by: made.by }
}

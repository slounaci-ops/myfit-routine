import { describe, expect, it } from 'vitest'
import { computeFinance, DEFAULT_SIM, simulate } from '@/lib/finance'
import { findDuplicates, normalizeName, similarity } from '@/lib/companies'
import { computeScore, scoreTotal } from '@/lib/score'
import { parseBlocks, toPlain } from '@/lib/richtext'
import { applyVars, checkDocument, mergeVars, type GenContext } from '@/lib/merge'
import { dossierSections, generateByRules } from '@/lib/generator'
import { inventedValues, phoneInText, verifyFacts } from '@/lib/facts'
import { CATEGORIES, DOC_TYPES, PARTNER_STEPS, STATUSES, stepApplies } from '@/lib/constants'
import { DEFAULT_EVENT } from '@/lib/event'
import { SEED_BUDGET, SEED_PARTNERS, seedPartnerRows } from '@/server/seed-data'
import { isPrivateIp } from '@/server/web'

const lines = SEED_BUDGET.map(([label, , saturday, weekend], i) => ({ id: `l${i}`, label, saturday, weekend }))
const byLabel = (rx: RegExp) => lines.find((l) => rx.test(l.label))!
const base = { lines, contributions: [], expenses: [], revenues: [], partners: [], formula: 'weekend' as const, openingBalance: 0 }

describe('budget', () => {
  it('reprend les totaux des deux formules', () => {
    expect(computeFinance({ ...base, formula: 'samedi' }).budget).toBe(34422)
    expect(computeFinance(base).budget).toBe(42896)
  })
  it('une contribution financière ne change pas les dépenses', () => {
    const f = computeFinance({ ...base, contributions: [{ partnerId: 'a', kind: 'financier', confirmed: 7500, realized: 2500, budgetLineId: null }] })
    expect([f.budget, f.netBudget, f.cashConfirmed, f.inKindConfirmed, f.toFinance, f.treasury]).toEqual([42896, 42896, 7500, 0, 42896 - 7500, 2500])
  })
  it('une prise en charge réduit son poste une seule fois et ne devient pas une recette', () => {
    const h = byLabel(/h[ôo]tel/i)
    const f = computeFinance({ ...base, contributions: [{ partnerId: 'a', kind: 'nature', confirmed: 1000, realized: 0, budgetLineId: h.id }] })
    expect(f.netBudget).toBe(42896 - 1000); expect(f.cashConfirmed).toBe(0); expect(f.toFinance).toBe(42896 - 1000)
    expect(f.lines.find((l) => l.id === h.id)!.remaining).toBe(h.weekend - 1000)
  })
  it('plafonne la prise en charge au poste et signale celles sans poste', () => {
    const h = byLabel(/h[ôo]tel/i)
    const f = computeFinance({ ...base, contributions: [{ partnerId: 'a', kind: 'nature', confirmed: h.weekend + 500, realized: 0, budgetLineId: h.id }, { partnerId: 'b', kind: 'nature', confirmed: 300, realized: 0, budgetLineId: null }] })
    expect(f.inKindConfirmed).toBe(h.weekend); expect(f.excess).toBe(500); expect(f.unassigned).toBe(300)
  })
  it('une dépense payée est aussi engagée, sans double compte', () => {
    const f = computeFinance({ ...base, openingBalance: 1000, expenses: [{ budgetLineId: null, amount: 200, status: 'payee' }, { budgetLineId: null, amount: 100, status: 'engagee' }] })
    expect([f.committed, f.paid, f.treasury]).toEqual([300, 200, 800])
  })
})
describe('simulateur', () => {
  it('atteint l’équilibre exactement au seuil annoncé', () => {
    const be = simulate(DEFAULT_SIM).breakEven!
    expect(simulate({ ...DEFAULT_SIM, participants: be }).result).toBeGreaterThanOrEqual(0)
    expect(simulate({ ...DEFAULT_SIM, participants: be - 1 }).result).toBeLessThan(0)
  })
  it('déduit la TVA et les commissions', () => {
    const r = simulate({ ...DEFAULT_SIM, participants: 100, sessions: 1, price: 120, pros: 0, vat: 20, commission: 5, commissionFixed: 1, sponsoring: 0, gala: 0, expenses: 0 })
    expect([r.gross, r.vatDue, r.fees, r.result]).toEqual([12000, 2000, 700, 9300])
  })
  it('n’invente pas de seuil si chaque billet coûte plus qu’il ne rapporte', () => expect(simulate({ ...DEFAULT_SIM, price: 1, commissionFixed: 5 }).breakEven).toBeNull())
})
describe('entreprises', () => {
  it('rapproche les variantes d’un nom, pas des sociétés différentes', () => {
    expect(normalizeName('Hôtel  Barrière')).toBe(normalizeName('hotel barriere'))
    expect(similarity('Décathlon SA', 'DECATHLON')).toBe(1)
    expect(similarity('Air France', 'Air Caraïbes')).toBeLessThan(0.82)
  })
  it('détecte un doublon par le site', () => expect(findDuplicates({ name: 'Autre nom', website: 'https://www.exemple.fr/x' }, [{ id: '1', name: 'Exemple', website: 'http://exemple.fr' }])).toHaveLength(1))
  it('précharge des prospects sans coordonnées ni accord supposés', () => {
    const rows = seedPartnerRows() as Record<string, unknown>[]
    expect(rows.length).toBe(76)
    for (const r of rows) { expect(r.status ?? 'a_rechercher').toBe('a_rechercher'); expect(r.email || r.phone || r.verifiedAt || '').toBe('') }
    for (const k of Object.keys(SEED_PARTNERS)) expect(CATEGORIES.map((c) => c[0])).toContain(k)
    const names = rows.map((r) => String(r.name)); expect(new Set(names).size).toBe(names.length)
  })
  it('compte 16 colonnes et 23 étapes, dont les étapes financières facultatives en nature', () => {
    expect(STATUSES).toHaveLength(16); expect(PARTNER_STEPS).toHaveLength(23)
    const k = PARTNER_STEPS.map((s) => (s as unknown as string[])[0])
    expect(k.filter((x) => stepApplies(x, 'nature')).length).toBeLessThan(23); expect(k.every((x) => stepApplies(x, 'financier') || x)).toBeTruthy()
  })
})

const partner = (o: object = {}) => ({ name: 'Air France', category: 'transport', sector: 'Compagnie aérienne', address: '', postalCode: '', city: '', country: 'France', website: '', phone: '', email: '', sportsHistory: '', relevance: '', pitch: '', partnershipType: 'nature', request: '', counterparts: '', amountRequested: 0, inKindRequested: 8000, status: 'a_rechercher', notes: '', meta: {}, ...o })
const ctx = (p: object = {}, o: object = {}): GenContext => ({ event: DEFAULT_EVENT, partner: partner(p), contact: null, offer: null, rights: {}, ...o })
const all = (s: { title: string; content: string }[]) => s.map((x) => `${x.title}\n${x.content}`).join('\n')
describe('documents', () => {
  it('produit un dossier de 12 sections propre à chaque entreprise', () => {
    const a = dossierSections(ctx()), b = dossierSections(ctx({ name: 'Decathlon', category: 'sport', sector: 'Équipement sportif', partnershipType: 'mixte' }))
    expect(a).toHaveLength(12); expect(all(a)).toContain('Air France'); expect(all(b)).not.toContain('Air France')
    expect(a.filter((s, i) => s.content !== b[i].content.replaceAll('Decathlon', 'Air France')).length).toBeGreaterThanOrEqual(4)
  })
  it.each(DOC_TYPES.map((d) => d[0]))('« %s » ne promet aucun droit non validé', (type) => {
    for (const p of [{}, { name: 'Decathlon', category: 'sport', partnershipType: 'financier', amountRequested: 7500, inKindRequested: 0 }, { name: 'Radio', category: 'media', partnershipType: 'media' }]) {
      const d = generateByRules(type as never, ctx(p)), w = checkDocument(`${d.subject}\n${all(d.sections)}`, {}, false)
      expect(w.filter((x) => !x.startsWith('Informations à compléter'))).toEqual([])
      expect(all(d.sections)).not.toMatch(/undefined|NaN|\{\{|60 ?%|null/)
    }
  })
  it('signale une promesse interdite', () => {
    expect(checkDocument('Lyoto Machida publiera une story sur ses réseaux sociaux.', {}, false).join()).toMatch(/Droit non validé/)
    expect(checkDocument('Vous recevrez dix invitations au gala.', {}, false)).toHaveLength(1)
    expect(checkDocument('Vous recevrez dix invitations au gala.', { invitations_gala: true }, false)).toHaveLength(0)
  })
  it('laisse visible une variable sans valeur', () => expect(applyVars('{{nom_contact}} / {{nom_entreprise}} / {{inconnue}}', mergeVars(ctx()))).toBe('[À compléter : Nom du contact] / Air France / {{inconnue}}'))
  it('garde le texte et retire la mise en forme', () => {
    expect(parseBlocks('### Titre\n- a\n- **b**\n\n| x | y |\n| 1 | 2 |').map((b) => b.t)).toEqual(['h', 'ul', 'table'])
    expect(toPlain('**gras** et\n- point')).not.toContain('**')
  })
})
describe('score', () => {
  it('reste entre 0 et 100 et conserve une correction manuelle', () => {
    const p = partner({ priority: 'haute', offerId: null }) as never, c = computeScore(p)
    expect(scoreTotal(c)).toBeGreaterThanOrEqual(0); expect(scoreTotal(c)).toBeLessThanOrEqual(100); expect(c.reduce((s, x) => s + x.max, 0)).toBe(100)
    const m = computeScore(p, [{ ...c[0], value: 1, reason: 'test', basis: 'manuel' }]); expect(m[0]).toMatchObject({ value: 1, basis: 'manuel' })
  })
})
it('situe une ville saisie sans code postal, ou reconnaît ne pas savoir', () => {
  const v = (o: object) => computeScore(partner(o) as never)[0]
  expect(v({ city: 'Roubaix' }).value).toBe(20); expect(v({ city: 'Arras' }).value).toBe(15); expect(v({ city: 'Lyon', postalCode: '69000' }).reason).toMatch(/hors de la région/); expect(v({ city: 'Trifouilly' }).reason).toMatch(/à vérifier/)
})
describe('garde-fou contre l’invention', () => {
  const page = 'Contact : presse@exemple.fr — Tél. 03 20 00 11 22. Marie Dupont, directrice marketing, marie.dupont@exemple.fr'
  const read = async (u: string) => (u === 'https://exemple.fr/contact' ? page : null), ok = new Set(['https://exemple.fr/contact', 'https://illisible.fr'])
  const f = (field: string, value: string, url = 'https://exemple.fr/contact') => ({ field, value, url, note: '', status: 'a_confirmer' as const })
  it('vérifie, met en doute ou écarte', async () => {
    const r = await verifyFacts([f('email', 'presse@exemple.fr'), f('phone', '+33 3 20 00 11 22')], [], ok, read)
    expect(r.facts.map((x) => x.status)).toEqual(['verifiee', 'verifiee'])
    expect((await verifyFacts([f('email', 'contact@exemple.fr')], [], ok, read)).facts).toEqual([])
    expect((await verifyFacts([f('email', 'esse@exemple.fr')], [], ok, read)).facts).toEqual([])
    expect((await verifyFacts([f('city', 'Lille', 'https://inventee.fr')], [], ok, read)).facts).toEqual([])
    expect((await verifyFacts([f('city', 'Lille', 'https://illisible.fr')], [], ok, read)).facts[0].status).toBe('a_confirmer')
  })
  it('n’accepte un interlocuteur que s’il figure dans la source, sans coordonnée privée', async () => {
    const c = (o: object) => ({ firstName: 'Marie', lastName: 'Dupont', role: '', email: '', phone: '', linkedin: '', url: 'https://exemple.fr/contact', status: 'a_confirmer' as const, ...o })
    const r = await verifyFacts([], [c({ email: 'marie.dupont@exemple.fr' }), c({ firstName: 'Paul', lastName: 'Martin' }), c({ email: 'marie@gmail.com', phone: '06 12 34 56 78' })], ok, read)
    expect(r.contacts).toHaveLength(2); expect(r.contacts[0].email).toBe('marie.dupont@exemple.fr'); expect(r.contacts[1]).toMatchObject({ email: '', phone: '' })
  })
  it('repère une valeur ajoutée dans un texte rédigé', () => {
    expect(phoneInText('03.20.00.11.22', page)).toBe(true)
    expect(inventedValues('Budget 9 999 €, écrire à faux@exemple.fr', 'Budget 8 000 €')).toHaveLength(2)
    expect(inventedValues('Budget 8 000 €', 'montant 8000')).toHaveLength(0)
  })
})
it('refuse les adresses réseau internes', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '169.254.169.254', '192.168.1.1', '172.20.0.1', '::1', 'fd00::1', '::ffff:127.0.0.1', '0.0.0.0', '100.64.0.1']) expect(isPrivateIp(ip), ip).toBe(true)
  for (const ip of ['8.8.8.8', '172.32.0.1', '2606:4700::1111']) expect(isPrivateIp(ip), ip).toBe(false)
})

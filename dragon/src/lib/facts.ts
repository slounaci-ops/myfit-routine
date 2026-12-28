import type { Fact, FoundContact } from './types'
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim()
const digits = (s: string) => s.replace(/\D/g, '').replace(/^(0033|33)(0)?/, '0')
const EMAIL = /^[^\s@<>"]+@[a-z0-9.-]+\.[a-z]{2,}$/i
const PERSONAL = /@(gmail|googlemail|hotmail|outlook|live|yahoo|ymail|icloud|me|free|orange|wanadoo|sfr|laposte|bbox|neuf|protonmail|proton|gmx|aol)\./i
export const isEmail = (s: string) => EMAIL.test(s)
export function phoneInText(phone: string, text: string) {
  const d = digits(phone)
  if (d.length < 9) return false
  return (text.match(/(?:\+|00)?\d[\d\s().\-/]{7,}\d/g) ?? []).some((m) => digits(m).includes(d)) || digits(text.replace(/\s/g, '')).includes(d)
}
export function valueInText(field: string, value: string, text: string) {
  if (field === 'email') { const t = norm(text), v = norm(value), i = t.indexOf(v); return i >= 0 && !/[a-z0-9._+-]/.test(t[i - 1] ?? ' ') }
  if (field === 'phone') return phoneInText(value, text)
  return norm(text).includes(norm(value))
}
const LITERAL = ['email', 'phone', 'postalCode', 'siren']
/**
 * Garde-fou contre l'invention. Pour chaque information proposée par l'IA :
 * - sans source issue de la recherche → écartée ;
 * - email ou téléphone absents d'une source relue → écartés ;
 * - présente mot pour mot dans la source → « Vérifiée » ; source illisible ou texte reformulé → « À confirmer ».
 */
export async function verifyFacts(facts: Fact[], contacts: FoundContact[], allowed: Set<string>, read: (url: string) => Promise<string | null>) {
  const warnings: string[] = [], cache = new Map<string, Promise<string | null>>()
  const page = (u: string) => { if (!cache.has(u)) cache.set(u, read(u)); return cache.get(u)! }
  const outF = await Promise.all(facts.map(async (f): Promise<Fact | null> => {
    const value = f.value.trim()
    if (!value) return null
    if (!f.url || !allowed.has(f.url)) { warnings.push(`« ${value.slice(0, 80)} » écarté : aucune source consultée ne l’appuie.`); return null }
    if (f.field === 'email' && !isEmail(value)) { warnings.push(`Adresse email mal formée écartée : ${value.slice(0, 80)}`); return null }
    if (f.field === 'website' || f.field === 'contactPage') {
      if (!/^https?:\/\/[^\s]+$/i.test(value)) return null
      const txt = await page(value)
      return { ...f, value, status: txt ? 'verifiee' : 'a_confirmer', note: f.note || (txt ? 'Page accessible' : 'Page non relue automatiquement') }
    }
    const txt = await page(f.url)
    if (!txt) return { ...f, value, status: 'a_confirmer', note: [f.note, 'source non relue automatiquement'].filter(Boolean).join(' — ') }
    if (valueInText(f.field, value, txt)) return { ...f, value, status: 'verifiee' }
    if (f.field === 'email' || f.field === 'phone') { warnings.push(`« ${value} » écarté : introuvable dans la source citée.`); return null }
    return { ...f, value, status: 'a_confirmer', note: [f.note, LITERAL.includes(f.field) ? 'valeur absente de la source relue' : 'formulation à relire dans la source'].filter(Boolean).join(' — ') }
  }))
  const outC = await Promise.all(contacts.map(async (c): Promise<FoundContact | null> => {
    const name = `${c.firstName} ${c.lastName}`.trim()
    if (!c.lastName.trim()) return null
    if (!c.url || !allowed.has(c.url)) { warnings.push(`Interlocuteur « ${name} » écarté : aucune source consultée ne l’appuie.`); return null }
    const txt = await page(c.url), r = { ...c }
    if (r.linkedin && !/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/(in|pub)\//i.test(r.linkedin)) r.linkedin = ''
    if (r.linkedin && !allowed.has(r.linkedin) && !(txt && norm(txt).includes(norm(r.linkedin)))) r.linkedin = ''
    // Coordonnées nominatives : seulement si elles sont professionnelles et lisibles dans la source.
    if (r.email && (!isEmail(r.email) || PERSONAL.test(r.email) || !txt || !valueInText('email', r.email, txt))) { warnings.push(`Email de ${name} écarté : non confirmé par une source professionnelle.`); r.email = '' }
    if (r.phone && (/^0[67]/.test(digits(r.phone)) || !txt || !phoneInText(r.phone, txt))) { warnings.push(`Téléphone de ${name} écarté : non confirmé ou mobile.`); r.phone = '' }
    if (txt && !(norm(txt).includes(norm(c.lastName)) && norm(txt).includes(norm(c.firstName)))) { warnings.push(`Interlocuteur « ${name} » écarté : absent de la source citée.`); return null }
    return { ...r, status: txt ? 'verifiee' : 'a_confirmer' }
  }))
  return { facts: outF.filter((x) => x !== null), contacts: outC.filter((x) => x !== null), warnings: [...new Set(warnings)] }
}

/** Montants, emails et téléphones présents dans un texte rédigé par l'IA mais absents des données fournies. */
export function inventedValues(text: string, known: string) {
  const out: string[] = []
  const num = (s: string) => s.replace(/[\s\u00a0\u202f.]/g, '').replace(/,\d+$/, '')
  const knownNums = new Set((known.match(/\d[\d\s\u00a0\u202f.,]*/g) ?? []).map(num))
  for (const m of text.match(/\d[\d\s\u00a0\u202f.,]*(?=\s?(€|euros?|EUR|\$|dollars?|%))/gi) ?? []) if (!knownNums.has(num(m))) out.push(`montant ou pourcentage « ${m.trim()} »`)
  for (const m of text.match(/[^\s@<>|()]+@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? []) if (!norm(known).includes(norm(m))) out.push(`adresse « ${m} »`)
  for (const m of text.match(/(?:\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}/g) ?? []) if (!phoneInText(m, known)) out.push(`numéro « ${m} »`)
  return [...new Set(out)]
}

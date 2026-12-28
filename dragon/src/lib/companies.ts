const LEGAL = /\b(sa|sas|sasu|sarl|eurl|sci|scop|groupe?|france|holding|the|le|la|les|l|de|du|des|d|et)\b/g
export function normalizeName(s: string) {
  const base = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()
  const short = base.replace(LEGAL, ' ').replace(/\s+/g, ' ').trim()
  return short || base
}
function bigrams(s: string) { const t = s.replace(/ /g, ''); const o: string[] = []; for (let i = 0; i < t.length - 1; i++) o.push(t.slice(i, i + 2)); return o }
export function similarity(a: string, b: string) {
  const x = normalizeName(a), y = normalizeName(b)
  if (x === y) return 1
  const bx = bigrams(x), by = bigrams(y)
  if (!bx.length || !by.length) return 0
  const pool = [...by]; let hit = 0
  for (const g of bx) { const i = pool.indexOf(g); if (i >= 0) { hit++; pool.splice(i, 1) } }
  return (2 * hit) / (bx.length + by.length)
}
const host = (u: string) => { try { return new URL(/^https?:/.test(u) ? u : `https://${u}`).hostname.replace(/^www\./, '') } catch { return '' } }
type P = { id: string; name: string; website?: string; siren?: string; groupName?: string; city?: string }
/** Doublons probables d'un nom parmi les fiches existantes. */
export function findDuplicates<T extends P>(c: { name: string; website?: string; siren?: string }, list: T[]) {
  return list.filter((p) => similarity(c.name, p.name) >= 0.82 || (!!c.siren && c.siren === p.siren) || (!!c.website && !!p.website && host(c.website) === host(p.website)))
}
export function duplicatePairs<T extends P>(list: T[]) {
  const out: [T, T][] = []
  list.forEach((a, i) => findDuplicates(a, list.slice(i + 1)).forEach((b) => out.push([a, b])))
  return out
}
export function groups<T extends P>(list: T[]) {
  const m = new Map<string, T[]>()
  for (const p of list) if (p.groupName) m.set(p.groupName, [...(m.get(p.groupName) ?? []), p])
  return [...m].filter(([, v]) => v.length > 1)
}

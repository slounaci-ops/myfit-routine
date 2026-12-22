import { getFood } from '../data/foods'
import { getRecipe } from '../data/recipes'
import type { MealSlot, Nutr } from '../data/types'
import { db, uid } from '../db/db'
import type { CustomFood, Entry } from '../db/models'
import { forGrams, recipeDairyCount, recipeNutr, roundNutr } from '../engine/nutrition'
import { dayKey } from './dates'

export async function addEntry(e: Omit<Entry, 'id' | 'createdAt'>) {
  await db.entries.add({ ...e, totals: roundNutr(e.totals), id: uid('e_'), createdAt: new Date().toISOString() })
}

export async function addFoodEntry(date: string, meal: MealSlot, src: { kind: 'base'; id: string } | { kind: 'custom'; food: CustomFood }, grams: number) {
  if (src.kind === 'base') {
    const f = getFood(src.id)!
    await addEntry({ date, meal, name: f.name, grams, per100: f.per100, totals: forGrams(f.per100, grams), dairy: f.dairy, dairyCount: f.dairy ? 1 : 0, source: 'base', refId: f.id })
  } else {
    const f = src.food
    await addEntry({ date, meal, name: f.brand ? `${f.name} (${f.brand})` : f.name, grams, per100: f.per100, totals: forGrams(f.per100, grams), dairy: f.dairy, dairyCount: f.dairy ? 1 : 0, source: f.source === 'scan' ? 'scan' : 'perso', refId: f.id })
  }
}

export async function addRecipeEntry(date: string, meal: MealSlot, recipeId: string, scale: number, portions = 1) {
  const r = getRecipe(recipeId)!
  const n = recipeNutr(r, scale * portions)
  const dc = recipeDairyCount(r)
  await addEntry({
    date,
    meal,
    name: r.name,
    qtyLabel: portions === 1 ? '1 portion' : `${portions.toLocaleString('fr-FR')} portions`,
    totals: n,
    dairy: dc > 0,
    dairyCount: dc,
    source: 'recette',
    refId: `${recipeId}@${scale}`,
  })
}

export async function updateEntryGrams(e: Entry, grams: number) {
  if (!e.per100) return
  await db.entries.update(e.id, { grams, totals: roundNutr(forGrams(e.per100, grams)) })
}

export async function scaleEntry(e: Entry, factor: number, label?: string) {
  await db.entries.update(e.id, { totals: roundNutr({ kcal: e.totals.kcal * factor, p: e.totals.p * factor, c: e.totals.c * factor, f: e.totals.f * factor, fiber: e.totals.fiber * factor }), qtyLabel: label ?? e.qtyLabel })
}

/** Copie les repas d'une date vers une autre */
export async function copyDay(from: string, to: string, meal?: MealSlot) {
  const list = (await db.entries.where('date').equals(from).toArray()).filter((e) => !meal || e.meal === meal)
  const now = Date.now()
  await db.entries.bulkAdd(list.map((e, i) => ({ ...e, id: uid('e_'), date: to, createdAt: new Date(now + i).toISOString() })))
  return list.length
}

export async function setWater(date: string, ml: number) {
  const d = (await db.days.get(date)) ?? { date, waterMl: 0 }
  await db.days.put({ ...d, waterMl: Math.max(0, ml) })
}

export async function patchDay(date: string, patch: { training?: boolean; note?: string }) {
  const d = (await db.days.get(date)) ?? { date, waterMl: 0 }
  await db.days.put({ ...d, ...patch })
}

export async function saveCustomFood(f: Omit<CustomFood, 'id' | 'createdAt'> & { id?: string }): Promise<CustomFood> {
  const existing = f.barcode ? await db.foods.where('barcode').equals(f.barcode).first() : undefined
  const food: CustomFood = { ...f, id: f.id ?? existing?.id ?? uid('f_'), createdAt: existing?.createdAt ?? new Date().toISOString() } as CustomFood
  await db.foods.put(food)
  return food
}

export async function recentRefs(limit = 25): Promise<Entry[]> {
  const all = await db.entries.orderBy('createdAt').reverse().limit(300).toArray()
  const seen = new Set<string>()
  const out: Entry[] = []
  for (const e of all) {
    const k = e.source + ':' + (e.refId ?? e.name)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(e)
    if (out.length >= limit) break
  }
  return out
}

export const todayKey = () => dayKey()

export function totalsOf(list: { totals: Nutr }[]): Nutr {
  return list.reduce((a, e) => ({ kcal: a.kcal + e.totals.kcal, p: a.p + e.totals.p, c: a.c + e.totals.c, f: a.f + e.totals.f, fiber: a.fiber + (e.totals.fiber ?? 0) }), { kcal: 0, p: 0, c: 0, f: 0, fiber: 0 })
}

// ———————————————————— Sauvegarde

export async function exportAll(): Promise<string> {
  const [profile, entries, foods, days, weights, menus, meals] = await Promise.all([db.profile.toArray(), db.entries.toArray(), db.foods.toArray(), db.days.toArray(), db.weights.toArray(), db.menus.toArray(), db.meals.toArray()])
  return JSON.stringify({ app: 'myfit-nutrition', version: 1, exportedAt: new Date().toISOString(), data: { profile, entries, foods, days, weights, menus, meals } }, null, 1)
}

export async function importAll(json: string, mode: 'remplacer' | 'fusionner') {
  const parsed = JSON.parse(json)
  if (parsed?.app !== 'myfit-nutrition' || !parsed.data) throw new Error('Ce fichier n’est pas une sauvegarde de MyFit Nutrition.')
  const d = parsed.data
  const tables = [db.profile, db.entries, db.foods, db.days, db.weights, db.menus, db.meals]
  await db.transaction('rw', tables, async () => {
    if (mode === 'remplacer') await Promise.all(tables.map((t) => t.clear()))
    if (d.profile?.length) await db.profile.bulkPut(d.profile)
    if (d.entries?.length) await db.entries.bulkPut(d.entries)
    if (d.foods?.length) await db.foods.bulkPut(d.foods)
    if (d.days?.length) await db.days.bulkPut(d.days)
    if (d.weights?.length) await db.weights.bulkPut(d.weights)
    if (d.menus?.length) await db.menus.bulkPut(d.menus)
    if (d.meals?.length) await db.meals.bulkPut(d.meals)
  })
  return { entries: d.entries?.length ?? 0 }
}

export async function exportCsv(): Promise<string> {
  const entries = await db.entries.orderBy('date').toArray()
  const SLOT: Record<string, string> = { petit_dej: 'Petit-déjeuner', dejeuner: 'Déjeuner', collation: 'Collation', diner: 'Dîner' }
  const cell = (v: unknown) => {
    const s = v === undefined || v === null ? '' : String(v)
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const n = (x: number) => String(Math.round(x * 10) / 10).replace('.', ',')
  const rows = [['Date', 'Repas', 'Aliment', 'Quantité', 'Calories (kcal)', 'Protéines (g)', 'Glucides (g)', 'Lipides (g)', 'Fibres (g)', 'Produit laitier'].join(';')]
  for (const e of entries) rows.push([e.date, SLOT[e.meal], e.name, e.grams ? `${e.grams} g` : e.qtyLabel ?? '', Math.round(e.totals.kcal), n(e.totals.p), n(e.totals.c), n(e.totals.f), n(e.totals.fiber ?? 0), e.dairy ? 'oui' : ''].map(cell).join(';'))
  return '\ufeff' + rows.join('\n')
}

export async function shareOrDownload(filename: string, content: string, type: string) {
  try {
    const file = new File([content], filename, { type })
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean }
    if (nav.canShare?.({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
      await navigator.share({ files: [file], title: filename })
      return
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') return
  }
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

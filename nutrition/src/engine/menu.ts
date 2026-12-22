import { getFood } from '../data/foods'
import { RECIPES, getRecipe } from '../data/recipes'
import type { FoodCategory, MealSlot, Nutr, Recipe } from '../data/types'
import type { DayMenu, MenuMeal, Profile } from '../db/models'
import { recipeDairyCount, recipeNutr, scaledIngredients, sumNutr } from './nutrition'
import { recipeAllowed } from './restrictions'
import type { Targets } from './targets'

export const SLOT_LABEL: Record<MealSlot, string> = {
  petit_dej: 'Petit-déjeuner',
  dejeuner: 'Déjeuner',
  collation: 'Collation',
  diner: 'Dîner',
}

export const SLOT_EMOJI: Record<MealSlot, string> = { petit_dej: '☀️', dejeuner: '🍽️', collation: '🍎', diner: '🌙' }

export function slotsFor(meals: 3 | 4): { slot: MealSlot; share: number }[] {
  return meals === 3
    ? [
        { slot: 'petit_dej', share: 0.27 },
        { slot: 'dejeuner', share: 0.38 },
        { slot: 'diner', share: 0.35 },
      ]
    : [
        { slot: 'petit_dej', share: 0.25 },
        { slot: 'dejeuner', share: 0.35 },
        { slot: 'collation', share: 0.1 },
        { slot: 'diner', share: 0.3 },
      ]
}

export const ALL_SLOTS: MealSlot[] = ['petit_dej', 'dejeuner', 'collation', 'diner']

const kindFor = (slot: MealSlot): Recipe['kind'] => (slot === 'petit_dej' ? 'petit_dej' : slot === 'collation' ? 'collation' : 'repas')

export function allowedRecipes(p: Profile, slot: MealSlot): Recipe[] {
  return RECIPES.filter((r) => r.kind === kindFor(slot) && recipeAllowed(r, { banned: p.banned, dairyMode: p.dairyMode, disliked: p.dislikedFoods }))
}

function round05(x: number) {
  return Math.round(x * 20) / 20
}

export interface MenuContext {
  random?: () => number
  /** Recettes utilisées récemment (à éviter pour la variété) */
  recent?: string[]
}

/** Génère les repas d'une journée qui s'approchent des objectifs */
export function generateDayMenu(p: Profile, targets: Targets, date: string, ctx: MenuContext = {}): DayMenu {
  const rnd = ctx.random ?? Math.random
  const recent = new Set(ctx.recent ?? [])
  const meals: MenuMeal[] = []
  let dairyUsed = 0
  const dairyMax = p.dairyMode === 'libre' ? 99 : p.dairyMode === 'eviter' ? 0 : p.dairyMax
  const used = new Set<string>()
  for (const { slot, share } of slotsFor(p.meals)) {
    const target = targets.kcal * share
    const protTarget = targets.p * share
    const [minS, maxS] = slot === 'collation' ? [0.5, 2] : [0.6, 1.8]
    const scored = allowedRecipes(p, slot)
      .filter((r) => !used.has(r.id))
      .filter((r) => dairyUsed + recipeDairyCount(r) <= dairyMax)
      .map((r) => {
        const base = recipeNutr(r, 1)
        const scale = round05(Math.min(maxS, Math.max(minS, target / Math.max(1, base.kcal))))
        const n = recipeNutr(r, scale)
        let score = Math.abs(n.kcal - target) / target * 3
        score += Math.abs(n.p - protTarget) / Math.max(10, protTarget) * 1.5
        if (recent.has(r.id)) score += 1.5
        if (p.dairyMode === 'limiter' && recipeDairyCount(r) > 0) score += 0.4
        score += rnd() * 0.9
        return { r, scale, score }
      })
      .sort((a, b) => a.score - b.score)
    const pick = scored[0]
    if (!pick) continue
    used.add(pick.r.id)
    dairyUsed += recipeDairyCount(pick.r)
    meals.push({ slot, recipeId: pick.r.id, scale: pick.scale })
  }
  return { date, meals, createdAt: new Date().toISOString() }
}

/** Remplace un repas par une autre recette du même type */
export function regenerateMeal(p: Profile, targets: Targets, menu: DayMenu, slot: MealSlot, rnd: () => number = Math.random): DayMenu {
  const cur = menu.meals.find((m) => m.slot === slot)
  const share = slotsFor(p.meals).find((s) => s.slot === slot)?.share ?? 0.3
  const target = targets.kcal * share
  const otherDairy = menu.meals.filter((m) => m.slot !== slot).reduce((a, m) => a + recipeDairyCount(getRecipe(m.recipeId)!), 0)
  const dairyMax = p.dairyMode === 'libre' ? 99 : p.dairyMode === 'eviter' ? 0 : p.dairyMax
  const pool = allowedRecipes(p, slot).filter((r) => r.id !== cur?.recipeId && !menu.meals.some((m) => m.recipeId === r.id) && otherDairy + recipeDairyCount(r) <= dairyMax)
  if (!pool.length) return menu
  const r = pool[Math.floor(rnd() * pool.length)]
  const [minS, maxS] = slot === 'collation' ? [0.5, 2] : [0.6, 1.8]
  const scale = round05(Math.min(maxS, Math.max(minS, target / Math.max(1, recipeNutr(r, 1).kcal))))
  const meals = menu.meals.some((m) => m.slot === slot) ? menu.meals.map((m) => (m.slot === slot ? { slot, recipeId: r.id, scale } : m)) : [...menu.meals, { slot, recipeId: r.id, scale }]
  return { ...menu, meals }
}

export function menuTotals(menu: DayMenu): Nutr {
  return sumNutr(menu.meals.map((m) => recipeNutr(getRecipe(m.recipeId)!, m.scale)))
}

export function menuDairyCount(menu: DayMenu): number {
  return menu.meals.reduce((a, m) => a + recipeDairyCount(getRecipe(m.recipeId)!), 0)
}

export function generateWeekMenus(p: Profile, targetsFor: (date: string) => Targets, dates: string[], rnd: () => number = Math.random): DayMenu[] {
  const out: DayMenu[] = []
  for (const d of dates) {
    const recent = out.slice(-2).flatMap((m) => m.meals.map((x) => x.recipeId))
    out.push(generateDayMenu(p, targetsFor(d), d, { random: rnd, recent }))
  }
  return out
}

export interface ShoppingItem {
  foodId: string
  name: string
  grams: number
  category: FoodCategory
}

/** Liste de courses agrégée (hors eau et épices en quantité négligeable) */
export function shoppingList(menus: DayMenu[]): ShoppingItem[] {
  const map = new Map<string, number>()
  for (const m of menus) {
    for (const meal of m.meals) {
      const r = getRecipe(meal.recipeId)
      if (!r) continue
      for (const { foodId, grams } of scaledIngredients(r, meal.scale)) map.set(foodId, (map.get(foodId) ?? 0) + grams)
    }
  }
  return [...map.entries()]
    .map(([foodId, grams]) => {
      const f = getFood(foodId)!
      return { foodId, name: f.name, grams: Math.round(grams), category: f.category }
    })
    .filter((x) => x.foodId !== 'eau')
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
}

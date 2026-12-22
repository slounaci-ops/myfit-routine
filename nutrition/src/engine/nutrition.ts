import { getFood } from '../data/foods'
import type { Nutr, Recipe } from '../data/types'

export const ZERO: Nutr = { kcal: 0, p: 0, c: 0, f: 0, fiber: 0 }

export function scaleNutr(n: Nutr, factor: number): Nutr {
  return { kcal: n.kcal * factor, p: n.p * factor, c: n.c * factor, f: n.f * factor, fiber: n.fiber * factor }
}

export function addNutr(a: Nutr, b: Nutr): Nutr {
  return { kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f, fiber: (a.fiber ?? 0) + (b.fiber ?? 0) }
}

export function sumNutr(list: Nutr[]): Nutr {
  return list.reduce(addNutr, { ...ZERO })
}

export function forGrams(per100: Nutr, grams: number): Nutr {
  return scaleNutr(per100, grams / 100)
}

export function roundNutr(n: Nutr): Nutr {
  return { kcal: Math.round(n.kcal), p: Math.round(n.p * 10) / 10, c: Math.round(n.c * 10) / 10, f: Math.round(n.f * 10) / 10, fiber: Math.round(n.fiber * 10) / 10 }
}

/** Grammes d'ingrédients d'une recette pour un facteur d'échelle donné (arrondis proprement) */
export function scaledIngredients(r: Recipe, scale: number): { foodId: string; grams: number }[] {
  return r.ingredients.map(([foodId, g]) => {
    const raw = g * scale
    const grams = raw < 20 ? Math.round(raw) : raw < 100 ? Math.round(raw / 5) * 5 : Math.round(raw / 10) * 10
    return { foodId, grams: Math.max(1, grams) }
  })
}

export function recipeNutr(r: Recipe, scale = 1): Nutr {
  return sumNutr(scaledIngredients(r, scale).map(({ foodId, grams }) => forGrams(getFood(foodId)?.per100 ?? ZERO, grams)))
}

export function recipeIsDairy(r: Recipe): boolean {
  return r.ingredients.some(([id]) => getFood(id)?.dairy)
}

export function recipeDairyCount(r: Recipe): number {
  return r.ingredients.filter(([id, g]) => getFood(id)?.dairy && g >= 10).length
}

/** Part énergétique des macronutriments (en %) */
export function macroSplit(n: Nutr) {
  const total = n.p * 4 + n.c * 4 + n.f * 9 || 1
  return { p: Math.round(((n.p * 4) / total) * 100), c: Math.round(((n.c * 4) / total) * 100), f: Math.round(((n.f * 9) / total) * 100) }
}

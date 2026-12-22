import { describe, expect, it } from 'vitest'
import { FOODS, getFood } from '../data/foods'
import { RECIPES, getRecipe } from '../data/recipes'
import { defaultProfile } from '../db/profile'
import type { Profile } from '../db/models'
import { generateDayMenu, generateWeekMenus, menuDairyCount, menuTotals, regenerateMeal, shoppingList, allowedRecipes } from './menu'
import { recipeNutr, scaledIngredients } from './nutrition'
import { analyzeProduct, isFoodAllowed, normalize, recipeAllowed } from './restrictions'
import { computeTargets } from './targets'
import { productFromOff } from './openfoodfacts'

const seeded = (s = 7) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const profile = (p: Partial<Profile> = {}): Profile => ({ ...defaultProfile(), sex: 'femme', age: 32, heightCm: 165, weightKg: 63, onboarded: true, ...p })

describe('Base d’aliments et recettes', () => {
  it('identifiants uniques et ingrédients existants', () => {
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length)
    expect(FOODS.length).toBeGreaterThanOrEqual(180)
    for (const r of RECIPES) for (const [id] of r.ingredients) expect(getFood(id), `${r.id} → ${id}`).toBeDefined()
  })
  it('aucun aliment haram dans la base', () => {
    for (const f of FOODS) expect(normalize(f.name)).not.toMatch(/porc|lard|jambon(?! de dinde)|vin |biere|rhum|alcool/)
  })
  it('aucune recette ne contient cannelle ou coriandre, même cachées', () => {
    for (const r of RECIPES) expect(recipeAllowed(r, { banned: ['cannelle', 'coriandre'], dairyMode: 'libre' }), r.id).toBe(true)
  })
  it('les mélanges contenant cannelle/coriandre sont masqués', () => {
    for (const id of ['cannelle', 'coriandre', 'curry', 'ras_el_hanout', 'harissa', 'quatre_epices']) expect(isFoodAllowed(getFood(id)!, ['cannelle', 'coriandre']), id).toBe(false)
    expect(isFoodAllowed(getFood('cumin')!, ['cannelle', 'coriandre'])).toBe(true)
  })
  it('le calcul des recettes est cohérent', () => {
    const n = recipeNutr(getRecipe('poulet_riz_brocoli')!, 1)
    expect(n.kcal).toBeGreaterThan(450)
    expect(n.kcal).toBeLessThan(650)
    expect(scaledIngredients(getRecipe('poulet_riz_brocoli')!, 1.5)[0].grams).toBe(200)
  })
})

describe('Objectifs', () => {
  it('maintien : calcul Mifflin-St Jeor', () => {
    const t = computeTargets(profile({ activity: 'leger', goal: 'maintien' }))
    // BMR = 630 + 1031.25 - 160 - 161 = 1340.25 ; ×1.375 = 1843
    expect(t.bmr).toBe(1340)
    expect(t.kcal).toBe(1840)
    expect(t.p * 4 + t.c * 4 + t.f * 9).toBeGreaterThan(t.kcal - 60)
    expect(t.complete).toBe(true)
  })
  it('perte : déficit modéré et jamais sous le métabolisme de base', () => {
    const t = computeTargets(profile({ goal: 'perte', pace: 'moderee', activity: 'sedentaire' }))
    expect(t.kcal).toBeGreaterThanOrEqual(t.bmr!)
  })
  it('jour de sport : bonus', () => {
    const p = profile()
    expect(computeTargets(p, true).kcal).toBe(computeTargets(p).kcal + 150)
  })
})

describe('Menus', () => {
  it('menu du jour proche de l’objectif, sans laitiers en mode « éviter »', () => {
    for (let i = 0; i < 20; i++) {
      const p = profile({ dairyMode: 'eviter' })
      const t = computeTargets(p)
      const m = generateDayMenu(p, t, '2026-12-22', { random: seeded(i + 1) })
      expect(m.meals.length).toBe(4)
      expect(menuDairyCount(m)).toBe(0)
      const tot = menuTotals(m)
      expect(Math.abs(tot.kcal - t.kcal) / t.kcal, `kcal ${tot.kcal} vs ${t.kcal}`).toBeLessThan(0.15)
    }
  })
  it('mode « limiter » : pas plus que le maximum de produits laitiers', () => {
    for (let i = 0; i < 20; i++) {
      const p = profile({ dairyMode: 'limiter', dairyMax: 1 })
      const m = generateDayMenu(p, computeTargets(p), 'x', { random: seeded(i + 3) })
      expect(menuDairyCount(m)).toBeLessThanOrEqual(1)
    }
  })
  it('respecte un ingrédient banni ajouté (ex. thon) et les aliments non aimés', () => {
    const p = profile({ banned: ['cannelle', 'coriandre', 'thon'], dislikedFoods: ['saumon'], meals: 3 })
    for (const slot of ['dejeuner', 'diner'] as const) for (const r of allowedRecipes(p, slot)) {
      expect(r.ingredients.some(([id]) => id.startsWith('thon') || id === 'saumon')).toBe(false)
    }
  })
  it('semaine variée et liste de courses', () => {
    const p = profile()
    const dates = ['1', '2', '3', '4', '5', '6', '7']
    const week = generateWeekMenus(p, () => computeTargets(p), dates, seeded(9))
    expect(week.length).toBe(7)
    for (let i = 1; i < 7; i++) expect(week[i].meals.find((m) => m.slot === 'dejeuner')!.recipeId).not.toBe(week[i - 1].meals.find((m) => m.slot === 'dejeuner')!.recipeId)
    const list = shoppingList(week)
    expect(list.length).toBeGreaterThan(15)
    expect(list.every((x) => x.grams > 0)).toBe(true)
  })
  it('régénérer un repas change la recette', () => {
    const p = profile()
    const t = computeTargets(p)
    const m = generateDayMenu(p, t, 'x', { random: seeded(2) })
    const m2 = regenerateMeal(p, t, m, 'diner', seeded(5))
    expect(m2.meals.find((x) => x.slot === 'diner')!.recipeId).not.toBe(m.meals.find((x) => x.slot === 'diner')!.recipeId)
  })
})

describe('Analyse des produits scannés', () => {
  const banned = ['cannelle', 'coriandre']
  it('détecte le porc et l’alcool', () => {
    expect(analyzeProduct({ ingredientsText: 'Farine, gélatine de porc, sucre' }, banned).halal).toBe('haram')
    expect(analyzeProduct({ ingredientsText: 'Cerises, sucre, kirsch 2%' }, banned).halal).toBe('haram')
    expect(analyzeProduct({ ingredientsText: 'Jambon cuit supérieur, sel' }, banned).halal).toBe('haram')
  })
  it('ne confond pas jambon de dinde, vinaigre de vin ou lait de coco', () => {
    const a = analyzeProduct({ ingredientsText: 'Jambon de dinde, sel, vinaigre de vin, lait de coco' }, banned)
    expect(a.halal).not.toBe('haram')
    expect(a.dairy).toBe(false)
  })
  it('signale gélatine non précisée et viande non certifiée', () => {
    expect(analyzeProduct({ ingredientsText: 'Sucre, gélatine, arômes' }, banned).halal).toBe('verifier')
    expect(analyzeProduct({ name: 'Nuggets de poulet', ingredientsText: 'Poulet 60%, chapelure' }, banned).halal).toBe('verifier')
    expect(analyzeProduct({ name: 'Nuggets de poulet', ingredientsText: 'Poulet', labels: ['en:halal'] }, banned).halal).toBe('label')
  })
  it('détecte cannelle/coriandre, y compris cachées, et les épices non détaillées', () => {
    expect(analyzeProduct({ ingredientsText: 'Biscuit, cannelle 1%' }, banned).bannedHits.length).toBe(1)
    expect(analyzeProduct({ ingredientsText: 'Riz, curry (curcuma, cumin)' }, banned).bannedHits.length).toBe(2)
    const w = analyzeProduct({ ingredientsText: 'Tomates, sel, épices' }, banned)
    expect(w.bannedHits.length).toBe(0)
    expect(w.bannedWarnings.length).toBe(1)
  })
  it('détecte les produits laitiers', () => {
    expect(analyzeProduct({ ingredientsText: 'Farine, beurre, sucre' }, banned).dairy).toBe(true)
    expect(analyzeProduct({ ingredientsText: 'x', allergens: ['en:milk'] }, banned).dairy).toBe(true)
  })
  it('convertit une fiche Open Food Facts', () => {
    const f = productFromOff('3017620422003', { product_name_fr: 'Pâte à tartiner', brands: 'Marque, Autre', nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9, fiber_100g: 0 }, ingredients_text_fr: 'Sucre, huile de palme, noisettes 13%, lait écrémé en poudre 8,7%, cacao', allergens_tags: ['en:milk', 'en:nuts'] }, banned)
    expect(f.per100.kcal).toBe(539)
    expect(f.brand).toBe('Marque')
    expect(f.dairy).toBe(true)
    expect(f.analysis!.halal).toBe('ok')
  })
})

import type { CustomFood } from '../db/models'
import { analyzeProduct } from './restrictions'

/**
 * Recherche d'un produit par code-barres dans Open Food Facts
 * (base de données publique, gratuite, sans compte).
 * Seul le code-barres est envoyé : aucune donnée personnelle.
 */
const FIELDS = [
  'product_name',
  'product_name_fr',
  'generic_name_fr',
  'brands',
  'nutriments',
  'ingredients_text_fr',
  'ingredients_text',
  'allergens_tags',
  'labels_tags',
  'categories_tags',
  'image_front_small_url',
  'serving_quantity',
].join(',')

export class ProductNotFound extends Error {}

export function isValidBarcode(code: string): boolean {
  return /^\d{8,14}$/.test(code)
}

export async function fetchProduct(barcode: string, banned: string[], signal?: AbortSignal): Promise<Omit<CustomFood, 'id' | 'createdAt'>> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`
  const res = await fetch(url, { signal })
  if (res.status === 404) throw new ProductNotFound('Produit introuvable')
  if (!res.ok) throw new Error(`Erreur ${res.status}`)
  const json = await res.json()
  if (json.status === 0 || !json.product) throw new ProductNotFound('Produit introuvable')
  return productFromOff(barcode, json.product, banned)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function productFromOff(barcode: string, p: any, banned: string[]): Omit<CustomFood, 'id' | 'createdAt'> {
  const n = p.nutriments ?? {}
  const num = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v !== '' ? Number(v) || 0 : 0)
  const kcal = num(n['energy-kcal_100g']) || (num(n['energy_100g']) ? num(n['energy_100g']) / 4.184 : 0)
  const name = p.product_name_fr || p.product_name || p.generic_name_fr || 'Produit sans nom'
  const ingredientsText = p.ingredients_text_fr || p.ingredients_text || ''
  const analysis = analyzeProduct({ name, ingredientsText, labels: p.labels_tags, allergens: p.allergens_tags, categories: p.categories_tags }, banned)
  const liquid = (p.categories_tags ?? []).some((c: string) => /beverages|boissons|milks|laits/.test(c))
  return {
    name,
    brand: typeof p.brands === 'string' ? p.brands.split(',')[0].trim() : undefined,
    barcode,
    per100: {
      kcal: Math.round(kcal),
      p: Math.round(num(n.proteins_100g) * 10) / 10,
      c: Math.round(num(n.carbohydrates_100g) * 10) / 10,
      f: Math.round(num(n.fat_100g) * 10) / 10,
      fiber: Math.round(num(n.fiber_100g) * 10) / 10,
    },
    dairy: analysis.dairy,
    liquid,
    portionG: num(p.serving_quantity) || undefined,
    analysis,
    ingredientsText,
    imageUrl: typeof p.image_front_small_url === 'string' ? p.image_front_small_url : undefined,
    source: 'scan',
  }
}

import type { Food, Recipe } from '../data/types'
import { getFood } from '../data/foods'
import type { DairyMode, ProductAnalysis } from '../db/models'

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Mélanges et produits qui contiennent souvent un ingrédient banni sans le nommer.
 * Clé = ingrédient banni (normalisé), valeurs = termes à rechercher.
 */
export const HIDDEN_SOURCES: Record<string, string[]> = {
  cannelle: ['cannelle', 'cinnamon', 'canela', 'cinnamomum', 'pain d epices', 'speculoos', 'quatre epices', '4 epices', 'garam masala', 'ras el hanout', 'ras el-hanout', 'epices a pain', 'mixed spice', 'pumpkin spice', 'curry'],
  coriandre: ['coriandre', 'coriander', 'cilantro', 'coriandrum', 'curry', 'ras el hanout', 'ras el-hanout', 'garam masala', 'chermoula', 'harissa', 'dukkah', 'zaatar', 'za atar'],
}

export function bannedTerms(banned: string[]): { key: string; terms: string[] }[] {
  return banned
    .map((b) => normalize(b))
    .filter(Boolean)
    .map((key) => ({ key, terms: [...new Set([key, ...(HIDDEN_SOURCES[key] ?? [])].map(normalize))] }))
}

/** Raisons pour lesquelles un aliment de la base est exclu (vide = autorisé) */
export function foodBlockReasons(food: Food, banned: string[]): string[] {
  const text = normalize([food.name, ...(food.contains ?? [])].join(' | '))
  const reasons: string[] = []
  for (const { key, terms } of bannedTerms(banned)) {
    if (terms.some((t) => text.includes(t))) reasons.push(`Contient ${key}`)
  }
  return reasons
}

export function isFoodAllowed(food: Food, banned: string[]): boolean {
  return foodBlockReasons(food, banned).length === 0
}

export function recipeAllowed(r: Recipe, opts: { banned: string[]; dairyMode: DairyMode; disliked?: string[] }): boolean {
  const terms = bannedTerms(opts.banned)
  const spiceText = normalize((r.spices ?? []).join(' | '))
  if (terms.some(({ terms: t }) => t.some((x) => spiceText.includes(x)))) return false
  for (const [id] of r.ingredients) {
    const f = getFood(id)
    if (!f) return false
    if (!isFoodAllowed(f, opts.banned)) return false
    if (opts.dairyMode === 'eviter' && f.dairy) return false
    if (opts.disliked?.includes(id)) return false
  }
  return true
}

// ———————————————————— Analyse d'un produit scanné

const HARAM_TERMS: [string, string][] = [
  ['porc', 'Contient du porc'],
  ['pork', 'Contient du porc'],
  ['lard', 'Contient du lard (porc)'],
  ['lardon', 'Contient des lardons (porc)'],
  ['saindoux', 'Contient du saindoux (porc)'],
  ['bacon', 'Contient du bacon'],
  ['chorizo', 'Contient du chorizo (porc en général)'],
  ['gelatine de porc', 'Gélatine de porc'],
  ['gelatine porcine', 'Gélatine de porc'],
  ['pork gelatin', 'Gélatine de porc'],
  ['alcool', 'Contient de l’alcool'],
  ['ethanol', 'Contient de l’alcool (éthanol)'],
  ['alcohol', 'Contient de l’alcool'],
  ['vin ', 'Contient du vin'],
  ['vin,', 'Contient du vin'],
  ['vin)', 'Contient du vin'],
  ['vin blanc', 'Contient du vin'],
  ['vin rouge', 'Contient du vin'],
  ['biere', 'Contient de la bière'],
  ['rhum', 'Contient du rhum'],
  ['liqueur', 'Contient de la liqueur'],
  ['cognac', 'Contient du cognac'],
  ['kirsch', 'Contient du kirsch'],
  ['calvados', 'Contient du calvados'],
  ['whisky', 'Contient du whisky'],
  ['marsala', 'Contient du marsala (vin)'],
  ['porto', 'Contient du porto (vin)'],
]

const CHECK_TERMS: [string, string][] = [
  ['gelatine', 'Gélatine d’origine non précisée'],
  ['gelatin', 'Gélatine d’origine non précisée'],
  ['e441', 'Gélatine (E441) d’origine non précisée'],
  ['e120', 'Carmin (E120), d’origine animale (insectes) : avis divergents'],
  ['carmin', 'Carmin (E120), d’origine animale (insectes) : avis divergents'],
  ['presure', 'Présure d’origine non précisée'],
  ['graisse animale', 'Graisse animale d’origine non précisée'],
  ['matiere grasse animale', 'Graisse animale d’origine non précisée'],
  ['e471', 'E471 (mono/diglycérides) : peut être d’origine animale'],
  ['e472', 'E472 : peut être d’origine animale'],
  ['l-cysteine', 'L-cystéine (E920) : origine à vérifier'],
  ['e920', 'L-cystéine (E920) : origine à vérifier'],
  ['arome de rhum', 'Arôme de rhum (support alcoolique possible)'],
  ['vinaigre de vin', 'Vinaigre de vin (considéré halal par la majorité, à votre appréciation)'],
]

const MEAT_TERMS = ['poulet', 'dinde', 'boeuf', 'veau', 'agneau', 'mouton', 'volaille', 'viande', 'canard', 'chicken', 'beef', 'lamb', 'turkey']

export interface ProductInput {
  name?: string
  ingredientsText?: string
  labels?: string[]
  allergens?: string[]
  categories?: string[]
}

export function analyzeProduct(input: ProductInput, banned: string[]): ProductAnalysis {
  const text = ` ${normalize([input.name ?? '', input.ingredientsText ?? ''].join(' , '))} `
  const labels = (input.labels ?? []).map(normalize)
  const hasHalalLabel = labels.some((l) => l.includes('halal'))
  const halalReasons: string[] = []
  // « vinaigre de vin » ne doit pas déclencher « vin »
  const textNoVinegar = text.replace(/vinaigre de vin/g, 'vinaigre_de_v')
  for (const [term, reason] of HARAM_TERMS) {
    const re = new RegExp(`(^|[^a-z])${term.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`)
    if (re.test(textNoVinegar) && !halalReasons.includes(reason)) halalReasons.push(reason)
  }
  // « jambon » seul = porc ; « jambon de dinde / volaille / poulet » = OK
  if (/jambon(?! de (dinde|volaille|poulet|boeuf))/.test(text)) halalReasons.push('Contient du jambon (porc, sauf mention contraire)')
  // la mention précise remplace la mention générique
  if (halalReasons.includes('Gélatine de porc')) halalReasons.splice(halalReasons.indexOf('Contient du porc'), halalReasons.includes('Contient du porc') ? 1 : 0)
  const haram = halalReasons.length > 0
  const checks: string[] = []
  for (const [term, reason] of CHECK_TERMS) {
    if (text.includes(term) && !checks.includes(reason) && !(term === 'gelatine' && halalReasons.some((r) => r.includes('Gélatine')))) checks.push(reason)
  }
  if (!hasHalalLabel && MEAT_TERMS.some((m) => new RegExp(`(^|[^a-z])${m}([^a-z]|$)`).test(text))) checks.push('Contient de la viande : vérifiez la certification halal')

  const bannedHits: string[] = []
  const bannedWarnings: string[] = []
  for (const { key, terms } of bannedTerms(banned)) {
    const hit = terms.find((t) => text.includes(t))
    if (hit) bannedHits.push(hit === key ? `Contient ${key}` : `Contient ${key} (via « ${hit} »)`)
  }
  if (!bannedHits.length && bannedTerms(banned).length && /(^|[^a-z])(epices|aromates|spices)([^a-z]|$)/.test(text)) {
    bannedWarnings.push('Contient des « épices » non détaillées : impossible de garantir l’absence de ' + banned.join(' et de ') + '.')
  }
  const allergens = (input.allergens ?? []).map(normalize)
  const dairy = allergens.some((a) => a.includes('milk') || a.includes('lait')) || /(^|[^a-z])(lait|creme|beurre|fromage|lactose|lactoserum|yaourt)([^a-z]|$)/.test(text.replace(/lait de coco|beurre de cacahuete|lait d amande|lait de soja/g, ''))

  return {
    halal: haram ? 'haram' : hasHalalLabel ? 'label' : checks.length ? 'verifier' : 'ok',
    halalReasons: haram ? halalReasons : checks,
    bannedHits,
    bannedWarnings,
    dairy,
  }
}

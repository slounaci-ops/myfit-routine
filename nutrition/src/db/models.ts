import type { MealSlot, Nutr } from '../data/types'

export type Sex = 'femme' | 'homme'
export type Activity = 'sedentaire' | 'leger' | 'modere' | 'actif' | 'tres_actif'
export type Goal = 'perte' | 'maintien' | 'muscle'
export type DairyMode = 'libre' | 'limiter' | 'eviter'

export interface Profile {
  id: 'me'
  onboarded: boolean
  firstName: string
  sex?: Sex
  age?: number
  heightCm?: number
  weightKg?: number
  activity: Activity
  goal: Goal
  pace: 'douce' | 'moderee'
  meals: 3 | 4
  dairyMode: DairyMode
  /** Nombre maximum de produits laitiers par jour en mode « limiter » */
  dairyMax: number
  /** Ingrédients bannis (texte libre, comparé sans accents) */
  banned: string[]
  /** Aliments que je n'aime pas (jamais proposés dans les menus) */
  dislikedFoods: string[]
  trainingBoost: boolean
  /** Objectifs saisis à la main (remplacent le calcul) */
  manual?: { kcal: number; p: number; c: number; f: number }
  waterGoalMl: number
  showKcal: boolean
  theme: 'clair' | 'sombre' | 'systeme'
  createdAt: string
}

export type EntrySource = 'base' | 'perso' | 'scan' | 'recette' | 'repas'

export interface Entry {
  id: string
  date: string // YYYY-MM-DD
  meal: MealSlot
  name: string
  /** Quantité en grammes (ou ml) quand elle a un sens */
  grams?: number
  /** Libellé de quantité (ex. « 1,2 portion ») */
  qtyLabel?: string
  per100?: Nutr
  totals: Nutr
  dairy?: boolean
  dairyCount?: number
  source: EntrySource
  refId?: string
  createdAt: string
}

export interface CustomFood {
  id: string
  name: string
  brand?: string
  barcode?: string
  per100: Nutr
  dairy?: boolean
  liquid?: boolean
  portionG?: number
  /** Analyse halal / ingrédients bannis (pour les produits scannés) */
  analysis?: ProductAnalysis
  ingredientsText?: string
  imageUrl?: string
  source: 'perso' | 'scan'
  createdAt: string
}

export interface ProductAnalysis {
  halal: 'label' | 'ok' | 'verifier' | 'haram'
  halalReasons: string[]
  bannedHits: string[]
  bannedWarnings: string[]
  dairy: boolean
}

export interface DayLog {
  date: string
  waterMl: number
  training?: boolean
  note?: string
}

export interface WeightEntry {
  date: string
  kg: number
}

export interface MenuMeal {
  slot: MealSlot
  recipeId: string
  scale: number
}

export interface DayMenu {
  date: string
  meals: MenuMeal[]
  createdAt: string
}

export interface SavedMeal {
  id: string
  name: string
  items: Omit<Entry, 'id' | 'date' | 'meal' | 'createdAt'>[]
  createdAt: string
}

export interface KV {
  key: string
  value: unknown
}

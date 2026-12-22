export interface Nutr {
  kcal: number
  p: number // protéines (g)
  c: number // glucides (g)
  f: number // lipides (g)
  fiber: number // fibres (g)
}

export type FoodCategory =
  | 'viandes'
  | 'poissons'
  | 'oeufs'
  | 'laitiers'
  | 'alternatives'
  | 'feculents'
  | 'pains'
  | 'legumineuses'
  | 'legumes'
  | 'fruits'
  | 'fruits_secs'
  | 'oleagineux'
  | 'matieres_grasses'
  | 'sucres'
  | 'boissons'
  | 'condiments'
  | 'epices'

export interface Portion {
  label: string
  g: number
}

export interface Food {
  id: string
  name: string
  category: FoodCategory
  /** Valeurs pour 100 g (ou 100 ml pour les liquides) */
  per100: Nutr
  portions?: Portion[]
  /** Produit laitier (lait, yaourt, fromage, beurre, crème…) */
  dairy?: boolean
  /** Viande : rappel de vérifier la certification halal */
  meat?: boolean
  /** Point d'attention halal (présure, alcool possible…) */
  check?: string
  /** Ingrédients contenus (pour exclure cannelle, coriandre…) */
  contains?: string[]
  liquid?: boolean
}

export type MealSlot = 'petit_dej' | 'dejeuner' | 'collation' | 'diner'

export interface Recipe {
  id: string
  name: string
  kind: 'petit_dej' | 'repas' | 'collation'
  /** Ingrédients pour 1 portion de base : [id d'aliment, grammes] */
  ingredients: [string, number][]
  /** Épices/aromates utilisés (quantités négligeables, servent au filtrage) */
  spices?: string[]
  steps: string[]
  prepMin: number
  tags?: string[]
}

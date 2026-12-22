import Dexie, { type Table } from 'dexie'
import type { CustomFood, DayLog, DayMenu, Entry, KV, Profile, SavedMeal, WeightEntry } from './models'

export class NutritionDB extends Dexie {
  profile!: Table<Profile, string>
  entries!: Table<Entry, string>
  foods!: Table<CustomFood, string>
  days!: Table<DayLog, string>
  weights!: Table<WeightEntry, string>
  menus!: Table<DayMenu, string>
  meals!: Table<SavedMeal, string>
  kv!: Table<KV, string>

  constructor() {
    super('myfit-nutrition')
    this.version(1).stores({
      profile: 'id',
      entries: 'id, date, [date+meal], refId, createdAt',
      foods: 'id, barcode, createdAt',
      days: 'date',
      weights: 'date',
      menus: 'date',
      meals: 'id, createdAt',
      kv: 'key',
    })
  }
}

export const db = new NutritionDB()

export function uid(prefix = ''): string {
  const r = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10)
  return `${prefix}${Date.now().toString(36)}${r}`
}

export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) {
      if (await navigator.storage.persisted()) return true
      return await navigator.storage.persist()
    }
  } catch {
    /* ignore */
  }
  return false
}

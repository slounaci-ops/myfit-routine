import Dexie, { type Table } from 'dexie'
import type {
  Achievement,
  ActiveSession,
  BodyEntry,
  CompletedSession,
  KV,
  Photo,
  PlannedSession,
  Profile,
  Template,
} from './models'

export class AppDB extends Dexie {
  profile!: Table<Profile, string>
  sessions!: Table<CompletedSession, string>
  active!: Table<ActiveSession, string>
  templates!: Table<Template, string>
  planned!: Table<PlannedSession, string>
  body!: Table<BodyEntry, string>
  photos!: Table<Photo, string>
  achievements!: Table<Achievement, string>
  kv!: Table<KV, string>

  constructor() {
    super('myfit-routine')
    this.version(1).stores({
      profile: 'id',
      sessions: 'id, date',
      active: 'id',
      templates: 'id, createdAt, favorite',
      planned: 'id, date',
      body: 'id, date',
      photos: 'id, kind, equipmentId',
      achievements: 'id',
      kv: 'key',
    })
  }
}

export const db = new AppDB()

export function uid(prefix = ''): string {
  const r = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10)
  return `${prefix}${Date.now().toString(36)}${r}`
}

/** Demande au navigateur de ne pas effacer les données (si possible). */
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

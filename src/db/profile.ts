import { EQUIPMENT_IDS } from '../data/equipment'
import { db } from './db'
import type { Profile } from './models'

export function defaultProfile(): Profile {
  return {
    id: 'me',
    onboarded: false,
    firstName: '',
    level: 'debutant',
    gymExperience: 'moins_6_mois',
    sessionsPerWeek: 3,
    avgDuration: 45,
    goals: [],
    priorityZones: [],
    likedExercises: [],
    avoidedExercises: [],
    favoriteExercises: [],
    limitations: '',
    availableEquipment: [...EQUIPMENT_IDS],
    trainingDays: [0, 2, 4],
    theme: 'systeme',
    beginnerMode: true,
    sound: true,
    vibration: true,
    keepAwake: true,
    defaultRestSec: 75,
    bodyTrackingEnabled: false,
    bodyMetrics: ['energie', 'sommeil', 'humeur', 'mensurations'],
    createdAt: new Date().toISOString(),
  }
}

export async function getProfile(): Promise<Profile> {
  const p = await db.profile.get('me')
  return p ? { ...defaultProfile(), ...p } : defaultProfile()
}

export async function saveProfile(patch: Partial<Profile>): Promise<void> {
  const current = await getProfile()
  await db.profile.put({ ...current, ...patch, id: 'me' })
}

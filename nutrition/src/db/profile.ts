import { db } from './db'
import type { Profile } from './models'

export const DEFAULT_BANNED = ['cannelle', 'coriandre']

export function defaultProfile(): Profile {
  return {
    id: 'me',
    onboarded: false,
    firstName: '',
    activity: 'leger',
    goal: 'maintien',
    pace: 'douce',
    meals: 4,
    dairyMode: 'limiter',
    dairyMax: 1,
    banned: [...DEFAULT_BANNED],
    dislikedFoods: [],
    trainingBoost: true,
    waterGoalMl: 1800,
    showKcal: true,
    theme: 'systeme',
    createdAt: new Date().toISOString(),
  }
}

export async function getProfile(): Promise<Profile> {
  const p = await db.profile.get('me')
  return p ? { ...defaultProfile(), ...p } : defaultProfile()
}

export async function saveProfile(patch: Partial<Profile>) {
  const cur = await getProfile()
  await db.profile.put({ ...cur, ...patch, id: 'me' })
}

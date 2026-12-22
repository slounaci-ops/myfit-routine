import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { db } from '../db/db'
import type { Profile } from '../db/models'
import { defaultProfile } from '../db/profile'

export function useProfile(): Profile | undefined {
  return useLiveQuery(async () => {
    const p = await db.profile.get('me')
    return p ? { ...defaultProfile(), ...p } : defaultProfile()
  }, [])
}

export function useEntries(date: string) {
  return useLiveQuery(() => db.entries.where('date').equals(date).sortBy('createdAt'), [date])
}

export function useDay(date: string) {
  return useLiveQuery(async () => (await db.days.get(date)) ?? { date, waterMl: 0 }, [date])
}

export function useCustomFoods() {
  return useLiveQuery(() => db.foods.orderBy('createdAt').reverse().toArray(), [])
}

export function useTheme(theme: Profile['theme'] | undefined) {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'sombre' || ((theme ?? 'systeme') === 'systeme' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', dark ? '#1a1c19' : '#f6f1e8'))
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}

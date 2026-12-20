import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from '../db/db'
import type { CompletedSession, Profile } from '../db/models'
import { defaultProfile } from '../db/profile'

/** Profil (undefined pendant le chargement initial) */
export function useProfile(): Profile | undefined {
  return useLiveQuery(async () => {
    const p = await db.profile.get('me')
    return p ? { ...defaultProfile(), ...p } : defaultProfile()
  }, [])
}

export function useSessions(): CompletedSession[] | undefined {
  return useLiveQuery(() => db.sessions.orderBy('date').reverse().toArray(), [])
}

export function useActiveSession() {
  return useLiveQuery(async () => (await db.active.get('current')) ?? null, [])
}

export function useTemplates() {
  return useLiveQuery(() => db.templates.orderBy('createdAt').reverse().toArray(), [])
}

export function usePlanned() {
  return useLiveQuery(() => db.planned.orderBy('date').toArray(), [])
}

export function useBodyEntries() {
  return useLiveQuery(() => db.body.orderBy('date').reverse().toArray(), [])
}

export function useMachinePhotos() {
  return useLiveQuery(() => db.photos.where('kind').equals('machine').toArray(), [])
}

/** URL d'objet pour un Blob, libérée automatiquement */
export function useBlobUrl(blob?: Blob): string | undefined {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) {
      setUrl(undefined)
      return
    }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

export function useNow(intervalMs = 1000, enabled = true): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!enabled) return
    const id = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs, enabled])
  return now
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

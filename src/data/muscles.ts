import type { MuscleId } from './types'

export const MUSCLES: Record<MuscleId, { label: string; short: string; group: 'haut' | 'tronc' | 'bas' }> = {
  epaules: { label: 'Épaules', short: 'Épaules', group: 'haut' },
  biceps: { label: 'Biceps', short: 'Biceps', group: 'haut' },
  triceps: { label: 'Triceps', short: 'Triceps', group: 'haut' },
  pectoraux: { label: 'Pectoraux', short: 'Pecs', group: 'haut' },
  abdominaux: { label: 'Abdominaux', short: 'Abdos', group: 'tronc' },
  obliques: { label: 'Obliques', short: 'Obliques', group: 'tronc' },
  dos: { label: 'Dos', short: 'Dos', group: 'haut' },
  lombaires: { label: 'Lombaires', short: 'Lombaires', group: 'tronc' },
  fessiers: { label: 'Fessiers', short: 'Fessiers', group: 'bas' },
  quadriceps: { label: 'Quadriceps', short: 'Quadris', group: 'bas' },
  ischios: { label: 'Ischio-jambiers', short: 'Ischios', group: 'bas' },
  adducteurs: { label: 'Adducteurs', short: 'Adducteurs', group: 'bas' },
  abducteurs: { label: 'Abducteurs', short: 'Abducteurs', group: 'bas' },
  mollets: { label: 'Mollets', short: 'Mollets', group: 'bas' },
}

export const MUSCLE_IDS = Object.keys(MUSCLES) as MuscleId[]

/** Taille relative du groupe musculaire : sert à doser le volume et la récupération */
export const MUSCLE_SIZE: Record<MuscleId, 'grand' | 'moyen' | 'petit'> = {
  epaules: 'moyen',
  biceps: 'petit',
  triceps: 'petit',
  pectoraux: 'grand',
  abdominaux: 'petit',
  obliques: 'petit',
  dos: 'grand',
  lombaires: 'petit',
  fessiers: 'grand',
  quadriceps: 'grand',
  ischios: 'moyen',
  adducteurs: 'petit',
  abducteurs: 'petit',
  mollets: 'petit',
}

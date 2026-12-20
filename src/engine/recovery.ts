import { getExercise } from '../data/exercises'
import { MUSCLE_IDS, MUSCLE_SIZE } from '../data/muscles'
import type { MuscleId } from '../data/types'
import type { CompletedSession } from '../db/models'

export type MuscleMap = Record<MuscleId, number>

export function emptyMuscleMap(): MuscleMap {
  return Object.fromEntries(MUSCLE_IDS.map((m) => [m, 0])) as MuscleMap
}

/** Nombre de séries « efficaces » par muscle pour une séance (principal = 1, secondaire = 0,4) */
export function sessionMuscleSets(s: CompletedSession, includeSecondary = true): MuscleMap {
  const map = emptyMuscleMap()
  for (const log of s.exercises) {
    const ex = getExercise(log.exerciseId)
    if (!ex || log.skipped) continue
    if (ex.category === 'etirement' || ex.category === 'echauffement') continue
    const done = log.sets.filter((x) => x.done).length
    if (!done) continue
    const factor = ex.category === 'cardio' ? 0.5 : 1
    for (const m of ex.primary) map[m] += done * factor
    if (includeSecondary) for (const m of ex.secondary) map[m] += done * 0.4 * factor
  }
  return map
}

/**
 * Niveau de fatigue estimé (0 à 1) de chaque muscle, à partir des séances
 * des 72 dernières heures. Sert à éviter de re-solliciter un muscle
 * sans récupération suffisante.
 */
export function muscleFatigue(history: CompletedSession[], now = new Date()): MuscleMap {
  const fatigue = emptyMuscleMap()
  const t = now.getTime()
  for (const s of history) {
    const hours = (t - new Date(s.endedAt ?? s.date).getTime()) / 3_600_000
    if (hours < 0 || hours > 72) continue
    const decay = hours < 24 ? 1 : hours < 48 ? 0.6 : 0.25
    const intensityFactor = s.intensity === 'soutenue' ? 1.15 : s.intensity === 'douce' ? 0.75 : 1
    const sets = sessionMuscleSets(s)
    for (const m of MUSCLE_IDS) fatigue[m] += sets[m] * decay * intensityFactor
  }
  for (const m of MUSCLE_IDS) {
    const threshold = MUSCLE_SIZE[m] === 'grand' ? 9 : MUSCLE_SIZE[m] === 'moyen' ? 7 : 6
    fatigue[m] = Math.min(1, fatigue[m] / threshold)
  }
  return fatigue
}

/** Date du dernier travail de chaque muscle (principal) */
export function lastWorked(history: CompletedSession[]): Partial<Record<MuscleId, string>> {
  const out: Partial<Record<MuscleId, string>> = {}
  const sorted = [...history].sort((a, b) => b.date.localeCompare(a.date))
  for (const s of sorted) {
    const sets = sessionMuscleSets(s, false)
    for (const m of MUSCLE_IDS) if (sets[m] > 0 && !out[m]) out[m] = s.date
  }
  return out
}

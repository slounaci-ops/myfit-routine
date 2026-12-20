import { getExercise } from '../data/exercises'
import { MUSCLE_IDS, MUSCLES } from '../data/muscles'
import type { CompletedSession, Feeling } from '../db/models'
import { addDays, dayKey, formatMonthShort, formatShortDate, startOfMonth, startOfWeek } from '../lib/dates'
import { emptyMuscleMap, sessionMuscleSets, type MuscleMap } from './recovery'

export function sessionsInRange(sessions: CompletedSession[], from: Date, to: Date) {
  const a = from.getTime()
  const b = to.getTime()
  return sessions.filter((s) => {
    const t = new Date(s.date).getTime()
    return t >= a && t < b
  })
}

export function thisWeek(sessions: CompletedSession[], now = new Date()) {
  const start = startOfWeek(now)
  return sessionsInRange(sessions, start, addDays(start, 7))
}

export function weeklySeries(sessions: CompletedSession[], weeks = 12, now = new Date()) {
  const start = startOfWeek(now)
  const out: { label: string; key: string; seances: number; minutes: number; cardio: number }[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const ws = addDays(start, -7 * i)
    const list = sessionsInRange(sessions, ws, addDays(ws, 7))
    out.push({
      label: formatShortDate(ws),
      key: dayKey(ws),
      seances: list.length,
      minutes: Math.round(list.reduce((a, s) => a + s.durationSec, 0) / 60),
      cardio: Math.round(list.reduce((a, s) => a + cardioSeconds(s), 0) / 60),
    })
  }
  return out
}

export function monthlySeries(sessions: CompletedSession[], months = 6, now = new Date()) {
  const out: { label: string; seances: number; minutes: number }[] = []
  for (let i = months - 1; i >= 0; i--) {
    const ms = startOfMonth(new Date(now.getFullYear(), now.getMonth() - i, 1))
    const me = new Date(ms.getFullYear(), ms.getMonth() + 1, 1)
    const list = sessionsInRange(sessions, ms, me)
    out.push({ label: formatMonthShort(ms), seances: list.length, minutes: Math.round(list.reduce((a, s) => a + s.durationSec, 0) / 60) })
  }
  return out
}

export function cardioSeconds(s: CompletedSession): number {
  let t = 0
  for (const log of s.exercises) {
    const ex = getExercise(log.exerciseId)
    if (!ex || ex.category !== 'cardio') continue
    for (const set of log.sets) if (set.done) t += set.durationSec ?? 0
  }
  return t
}

/** Évolution de la charge maximale (et du volume) pour un exercice */
export function loadSeries(exerciseId: string, sessions: CompletedSession[]) {
  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date))
  const out: { label: string; date: string; charge?: number; volume: number; reps: number; duree?: number }[] = []
  for (const s of sorted) {
    for (const log of s.exercises) {
      if (log.exerciseId !== exerciseId) continue
      const done = log.sets.filter((x) => x.done)
      if (!done.length) continue
      const weights = done.map((x) => x.weight ?? 0)
      const maxW = Math.max(...weights)
      const durations = done.map((x) => x.durationSec ?? 0)
      out.push({
        label: formatShortDate(s.date),
        date: s.date,
        charge: maxW > 0 ? maxW : undefined,
        volume: Math.round(done.reduce((a, x) => a + (x.weight ?? 0) * (x.reps ?? 0), 0)),
        reps: done.reduce((a, x) => a + (x.reps ?? 0), 0),
        duree: Math.max(...durations) || undefined,
      })
    }
  }
  return out
}

/** Exercices ayant au moins une performance enregistrée */
export function trackedExercises(sessions: CompletedSession[]): string[] {
  const count = new Map<string, number>()
  for (const s of sessions) for (const l of s.exercises) if (l.sets.some((x) => x.done)) count.set(l.exerciseId, (count.get(l.exerciseId) ?? 0) + 1)
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id)
}

export function muscleDistribution(sessions: CompletedSession[]): { id: string; label: string; series: number }[] {
  const total: MuscleMap = emptyMuscleMap()
  for (const s of sessions) {
    const m = sessionMuscleSets(s, false)
    for (const k of MUSCLE_IDS) total[k] += m[k]
  }
  return MUSCLE_IDS.map((k) => ({ id: k, label: MUSCLES[k].short, series: Math.round(total[k]) }))
    .filter((x) => x.series > 0)
    .sort((a, b) => b.series - a.series)
}

export function weekMuscleMap(sessions: CompletedSession[], now = new Date()): MuscleMap {
  const total = emptyMuscleMap()
  for (const s of thisWeek(sessions, now)) {
    const m = sessionMuscleSets(s, true)
    for (const k of MUSCLE_IDS) total[k] += m[k]
  }
  return total
}

export const FEELING_SCORE: Record<Feeling, number> = {
  tres_bien: 5,
  bien: 4,
  fatiguee: 3,
  tres_fatiguee: 2,
  douleur: 1,
}

export const FEELING_LABEL: Record<Feeling, string> = {
  tres_bien: 'Très bien',
  bien: 'Bien',
  fatiguee: 'Fatiguée',
  tres_fatiguee: 'Très fatiguée',
  douleur: 'Inconfort ou douleur',
}

export const FEELING_EMOJI: Record<Feeling, string> = {
  tres_bien: '😄',
  bien: '🙂',
  fatiguee: '😮‍💨',
  tres_fatiguee: '😴',
  douleur: '🩹',
}

export function feelingSeries(sessions: CompletedSession[]) {
  return [...sessions]
    .filter((s) => s.feeling)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-20)
    .map((s) => ({ label: formatShortDate(s.date), ressenti: FEELING_SCORE[s.feeling!], nom: FEELING_LABEL[s.feeling!] }))
}

/** Régularité : nombre de semaines consécutives (jusqu'à cette semaine) avec au moins une séance */
export function regularityStreak(sessions: CompletedSession[], now = new Date()): number {
  let streak = 0
  let ws = startOfWeek(now)
  // la semaine en cours ne casse pas la série si elle est vide
  if (!sessionsInRange(sessions, ws, addDays(ws, 7)).length) ws = addDays(ws, -7)
  while (sessionsInRange(sessions, ws, addDays(ws, 7)).length) {
    streak++
    ws = addDays(ws, -7)
  }
  return streak
}

export function totalSeconds(sessions: CompletedSession[]) {
  return sessions.reduce((a, s) => a + s.durationSec, 0)
}

export function countDoneSets(s: CompletedSession) {
  return s.exercises.reduce((a, l) => a + l.sets.filter((x) => x.done).length, 0)
}

export function countDoneExercises(s: CompletedSession) {
  return s.exercises.filter((l) => !l.skipped && l.sets.some((x) => x.done)).length
}

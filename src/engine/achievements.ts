import type { CompletedSession } from '../db/models'
import { addDays, startOfWeek } from '../lib/dates'
import { cardioSeconds, sessionsInRange, totalSeconds } from './stats'
import { MUSCLE_IDS } from '../data/muscles'
import { sessionMuscleSets } from './recovery'

export interface AchievementDef {
  id: string
  title: string
  description: string
  emoji: string
  check: (ctx: { sessions: CompletedSession[]; weeklyGoal: number }) => boolean
}

function bestConsecutiveWeeks(sessions: CompletedSession[]): number {
  if (!sessions.length) return 0
  const weeks = new Set(sessions.map((s) => startOfWeek(new Date(s.date)).getTime()))
  let best = 0
  for (const w of weeks) {
    let n = 0
    let cur = new Date(w)
    while (weeks.has(cur.getTime())) {
      n++
      cur = addDays(cur, 7)
    }
    best = Math.max(best, n)
  }
  return best
}

function reachedWeeklyGoal(sessions: CompletedSession[], goal: number): boolean {
  if (!goal) return false
  const counts = new Map<number, number>()
  for (const s of sessions) {
    const w = startOfWeek(new Date(s.date)).getTime()
    counts.set(w, (counts.get(w) ?? 0) + 1)
  }
  return [...counts.values()].some((c) => c >= goal)
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'premiere', title: 'Premier pas', description: 'Terminer votre première séance', emoji: '🌱', check: ({ sessions }) => sessions.length >= 1 },
  { id: 's5', title: 'Belle habitude', description: '5 séances réalisées', emoji: '🌿', check: ({ sessions }) => sessions.length >= 5 },
  { id: 's10', title: 'Dix fois pour moi', description: '10 séances réalisées', emoji: '🌸', check: ({ sessions }) => sessions.length >= 10 },
  { id: 's25', title: 'Routine installée', description: '25 séances réalisées', emoji: '🌳', check: ({ sessions }) => sessions.length >= 25 },
  { id: 's50', title: 'Cinquante moments pour soi', description: '50 séances réalisées', emoji: '🌻', check: ({ sessions }) => sessions.length >= 50 },
  { id: 's100', title: 'Cent séances', description: '100 séances réalisées', emoji: '🏵️', check: ({ sessions }) => sessions.length >= 100 },
  { id: 'objectif', title: 'Objectif de la semaine', description: 'Atteindre votre objectif hebdomadaire une fois', emoji: '🎯', check: ({ sessions, weeklyGoal }) => reachedWeeklyGoal(sessions, weeklyGoal) },
  { id: 'reg3', title: 'Régularité douce', description: 'Au moins une séance 3 semaines de suite', emoji: '📆', check: ({ sessions }) => bestConsecutiveWeeks(sessions) >= 3 },
  { id: 'reg8', title: 'Deux mois réguliers', description: 'Au moins une séance 8 semaines de suite', emoji: '🗓️', check: ({ sessions }) => bestConsecutiveWeeks(sessions) >= 8 },
  { id: 'h5', title: '5 heures pour moi', description: '5 heures d’activité cumulées', emoji: '⏳', check: ({ sessions }) => totalSeconds(sessions) >= 5 * 3600 },
  { id: 'h20', title: '20 heures pour moi', description: '20 heures d’activité cumulées', emoji: '⌛', check: ({ sessions }) => totalSeconds(sessions) >= 20 * 3600 },
  { id: 'curieuse', title: 'Curiosité', description: 'Essayer 10 exercices différents', emoji: '🔎', check: ({ sessions }) => distinctExercises(sessions) >= 10 },
  { id: 'exploratrice', title: 'Exploratrice', description: 'Essayer 25 exercices différents', emoji: '🧭', check: ({ sessions }) => distinctExercises(sessions) >= 25 },
  { id: 'zen', title: 'Pause bien-être', description: 'Réaliser une séance de mobilité ou une séance douce', emoji: '🧘‍♀️', check: ({ sessions }) => sessions.some((s) => s.type === 'mobilite' || s.type === 'douce') },
  { id: 'souffle', title: 'Bon souffle', description: '60 minutes de cardio cumulées', emoji: '🫁', check: ({ sessions }) => sessions.reduce((a, s) => a + cardioSeconds(s), 0) >= 3600 },
  { id: 'ecoute', title: 'À l’écoute de mon corps', description: 'Donner votre ressenti sur 10 exercices', emoji: '💬', check: ({ sessions }) => sessions.reduce((a, s) => a + s.exercises.filter((e) => e.feedback).length, 0) >= 10 },
  { id: 'journal', title: 'Journal de bord', description: 'Écrire 5 notes de séance', emoji: '📝', check: ({ sessions }) => sessions.filter((s) => s.note && s.note.trim()).length >= 5 },
  { id: 'progres', title: 'Petit progrès', description: 'Augmenter une charge par rapport à la fois précédente', emoji: '📈', check: ({ sessions }) => hasLoadIncrease(sessions) },
  { id: 'complet', title: 'Corps complet', description: 'Travailler toutes les zones musculaires en une semaine', emoji: '✨', check: ({ sessions }) => fullBodyWeek(sessions) },
]

function distinctExercises(sessions: CompletedSession[]) {
  const set = new Set<string>()
  for (const s of sessions) for (const l of s.exercises) if (l.sets.some((x) => x.done)) set.add(l.exerciseId)
  return set.size
}

function hasLoadIncrease(sessions: CompletedSession[]) {
  const best = new Map<string, number>()
  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date))
  for (const s of sorted) {
    for (const l of s.exercises) {
      const w = Math.max(0, ...l.sets.filter((x) => x.done).map((x) => x.weight ?? 0))
      if (!w) continue
      const prev = best.get(l.exerciseId)
      if (prev !== undefined && w > prev) return true
      best.set(l.exerciseId, Math.max(prev ?? 0, w))
    }
  }
  return false
}

function fullBodyWeek(sessions: CompletedSession[]) {
  const weeks = new Set(sessions.map((s) => startOfWeek(new Date(s.date)).getTime()))
  for (const w of weeks) {
    const list = sessionsInRange(sessions, new Date(w), addDays(new Date(w), 7))
    const worked = new Set<string>()
    for (const s of list) {
      const m = sessionMuscleSets(s, false)
      for (const k of MUSCLE_IDS) if (m[k] > 0) worked.add(k)
    }
    if (worked.size === MUSCLE_IDS.length) return true
  }
  return false
}

export function evaluateAchievements(sessions: CompletedSession[], weeklyGoal: number): string[] {
  return ACHIEVEMENTS.filter((a) => a.check({ sessions, weeklyGoal })).map((a) => a.id)
}

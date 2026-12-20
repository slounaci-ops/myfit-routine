import { describe, expect, it } from 'vitest'
import { EQUIPMENT_IDS } from '../data/equipment'
import { EXERCISES, getExercise } from '../data/exercises'
import { MUSCLE_IDS } from '../data/muscles'
import type { CompletedSession, ExerciseLog } from '../db/models'
import { alternativesFor, DURATIONS, generateSession, isAvailable, planDuration, SESSION_TYPES } from './generator'
import { adaptPlanning, generateFourWeeks, generateWeek } from './planner'
import { suggestNext } from './progression'
import { muscleFatigue } from './recovery'
import { evaluateAchievements } from './achievements'

function seeded(seed = 42) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function fakeSession(date: Date, logs: Partial<ExerciseLog>[], extra: Partial<CompletedSession> = {}): CompletedSession {
  return {
    id: 's' + date.getTime() + Math.random(),
    date: date.toISOString(),
    endedAt: date.toISOString(),
    durationSec: 2700,
    title: 'Test',
    type: 'bas',
    zones: [],
    intensity: 'moderee',
    energy: 2,
    dayGoal: 'tonification',
    exercises: logs.map((l, i) => ({
      uid: 'u' + i,
      exerciseId: l.exerciseId!,
      phase: 'principal',
      target: l.target ?? { sets: 3, repsMin: 10, repsMax: 12, restSec: 60 },
      sets: l.sets ?? [],
      feedback: l.feedback,
    })),
    plan: {} as never,
    ...extra,
  }
}

describe('Bibliothèque', () => {
  it('contient au moins 60 exercices avec des identifiants uniques', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(60)
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length)
  })
  it('chaque alternative référence un exercice existant', () => {
    for (const e of EXERCISES) for (const a of e.alternatives) expect(getExercise(a), `${e.id} → ${a}`).toBeDefined()
  })
  it('chaque fiche est complète', () => {
    for (const e of EXERCISES) {
      expect(e.steps.length, e.id).toBeGreaterThan(0)
      expect(e.mistakes.length, e.id).toBeGreaterThan(0)
      expect(e.precautions.length, e.id).toBeGreaterThan(0)
      expect(e.primary.length, e.id).toBeGreaterThan(0)
      expect(e.breathing.length, e.id).toBeGreaterThan(0)
    }
  })
  it('chaque zone musculaire possède au moins 2 exercices de renforcement', () => {
    for (const m of MUSCLE_IDS) {
      const n = EXERCISES.filter((e) => (e.category === 'force' || e.category === 'gainage') && e.primary.includes(m)).length
      expect(n, m).toBeGreaterThanOrEqual(2)
    }
  })
})

describe('Générateur de séances', () => {
  const base = { zones: [], dayGoal: 'tonification' as const, energy: 2 as const, intensity: 'moderee' as const, equipment: EQUIPMENT_IDS }

  it('respecte approximativement la durée pour chaque durée et chaque type', () => {
    for (const type of SESSION_TYPES.map((t) => t.id)) {
      for (const d of DURATIONS) {
        const plan = generateSession({ ...base, type, durationMin: d, zones: type === 'personnalisee' ? ['fessiers', 'dos'] : [] }, { level: 'intermediaire', random: seeded(d) })
        const total = planDuration(plan.items)
        expect(total, `${type} ${d}`).toBeLessThanOrEqual(d + 4)
        expect(total, `${type} ${d}`).toBeGreaterThanOrEqual(d * 0.65)
        expect(plan.items.some((i) => i.phase === 'echauffement'), `${type} ${d} échauffement`).toBe(true)
        expect(plan.items.some((i) => i.phase === 'retour'), `${type} ${d} retour au calme`).toBe(true)
      }
    }
  })

  it('cible les zones sélectionnées', () => {
    const plan = generateSession({ ...base, type: 'personnalisee', durationMin: 45, zones: ['fessiers', 'abducteurs'] }, { level: 'intermediaire', random: seeded(1) })
    const main = plan.items.filter((i) => i.phase === 'principal').map((i) => getExercise(i.exerciseId)!)
    expect(main.length).toBeGreaterThan(2)
    for (const e of main) expect(e.primary.some((m) => m === 'fessiers' || m === 'abducteurs') || e.secondary.includes('fessiers')).toBe(true)
  })

  it('n’utilise que le matériel disponible et exclut les exercices à éviter', () => {
    const equipment = ['halteres', 'banc', 'tapis_course'] as const
    const plan = generateSession({ ...base, type: 'full_body', durationMin: 60, equipment: [...equipment] }, { level: 'intermediaire', avoided: ['squat_goblet'], random: seeded(3) })
    for (const it of plan.items) {
      const e = getExercise(it.exerciseId)!
      expect(isAvailable(e, [...equipment]), e.id).toBe(true)
      expect(e.id).not.toBe('squat_goblet')
    }
  })

  it('ne propose pas d’exercices avancés à une débutante', () => {
    for (let i = 0; i < 20; i++) {
      const plan = generateSession({ ...base, type: 'bas', durationMin: 60 }, { level: 'debutant', random: seeded(i + 10) })
      for (const it of plan.items) expect(getExercise(it.exerciseId)!.difficulty).toBeLessThan(3)
    }
  })

  it('tient compte de la récupération (jambes travaillées hier)', () => {
    const yesterday = new Date(Date.now() - 20 * 3600_000)
    const heavy = fakeSession(yesterday, [
      { exerciseId: 'presse_cuisses', sets: Array(4).fill({ done: true, weight: 60, reps: 12 }) },
      { exerciseId: 'leg_extension', sets: Array(4).fill({ done: true, weight: 30, reps: 12 }) },
      { exerciseId: 'squat_goblet', sets: Array(4).fill({ done: true, weight: 12, reps: 12 }) },
    ])
    const f = muscleFatigue([heavy])
    expect(f.quadriceps).toBeGreaterThan(0.6)
    const plan = generateSession({ ...base, type: 'full_body', durationMin: 45 }, { level: 'intermediaire', history: [heavy], random: seeded(5) })
    expect(plan.notes.join(' ')).toMatch(/récupération/)
  })

  it('propose des alternatives sans la même machine quand elle est occupée', () => {
    const alts = alternativesFor('presse_cuisses', { equipment: EQUIPMENT_IDS, busyMachine: true })
    expect(alts.length).toBeGreaterThan(0)
    for (const a of alts) expect(a.equipment).not.toBe('presse_cuisses')
  })
})

describe('Suivi des charges', () => {
  const t = (d: number) => new Date(Date.now() - d * 86400_000)
  it('ne propose aucun poids universel la première fois', () => {
    const s = suggestNext('chest_press', [])
    expect(s.kind).toBe('premiere')
    expect(s.weight).toBeUndefined()
  })
  it('propose une petite augmentation seulement si toutes les répétitions sont atteintes et le ressenti adapté', () => {
    const sess = fakeSession(t(3), [{ exerciseId: 'chest_press', feedback: 'adapte', sets: Array(3).fill({ done: true, weight: 20, reps: 12 }) }])
    const s = suggestNext('chest_press', [sess])
    expect(s.kind).toBe('augmenter')
    expect(s.weight).toBe(22.5)
  })
  it('garde la charge si c’était difficile', () => {
    const sess = fakeSession(t(3), [{ exerciseId: 'chest_press', feedback: 'difficile', sets: Array(3).fill({ done: true, weight: 20, reps: 12 }) }])
    expect(suggestNext('chest_press', [sess]).kind).toBe('garder')
  })
  it('propose d’alléger si trop difficile', () => {
    const sess = fakeSession(t(3), [{ exerciseId: 'chest_press', feedback: 'trop_difficile', sets: Array(3).fill({ done: true, weight: 20, reps: 8 }) }])
    const s = suggestNext('chest_press', [sess])
    expect(s.kind).toBe('alleger')
    expect(s.weight!).toBeLessThan(20)
  })
  it('sans ressenti, exige deux séances réussies avant de proposer une hausse', () => {
    const one = fakeSession(t(3), [{ exerciseId: 'leg_extension', sets: Array(3).fill({ done: true, weight: 30, reps: 12 }) }])
    expect(suggestNext('leg_extension', [one]).kind).toBe('garder')
    const two = fakeSession(t(6), [{ exerciseId: 'leg_extension', sets: Array(3).fill({ done: true, weight: 30, reps: 12 }) }])
    expect(suggestNext('leg_extension', [one, two]).kind).toBe('augmenter')
  })
})

describe('Planification', () => {
  const monday = new Date(2026, 11, 14)
  it('génère une semaine avec les jours choisis et des jours de repos', () => {
    const w = generateWeek({ weekStart: monday, trainingDays: [0, 2, 4], sessionsPerWeek: 3, goals: ['fessiers'], durationMin: 45, level: 'debutant' })
    expect(w.filter((p) => p.kind === 'seance').length).toBe(3)
    expect(w.filter((p) => p.kind === 'repos').length).toBe(4)
    expect(w.some((p) => p.type === 'fessiers_jambes')).toBe(true)
  })
  it('génère 4 semaines progressives avec semaine allégée', () => {
    const w = generateFourWeeks({ weekStart: monday, trainingDays: [1, 3, 5], sessionsPerWeek: 3, goals: [], durationMin: 60, level: 'intermediaire' })
    const s = w.filter((p) => p.kind === 'seance')
    expect(s.length).toBe(12)
    expect(s.filter((p) => p.week === 4).every((p) => p.intensity === 'douce' && p.durationMin === 45)).toBe(true)
  })
  it('déplace une séance manquée sans pénalité', () => {
    const w = generateWeek({ weekStart: monday, trainingDays: [0, 2, 4], sessionsPerWeek: 3, goals: [], durationMin: 45, level: 'debutant' })
    const today = new Date(2026, 11, 16) // mercredi
    const { moved, updated } = adaptPlanning(w, today, [0, 2, 4, 5])
    expect(moved.length).toBe(1)
    expect(moved[0].date >= '2026-12-16').toBe(true)
    const dates = updated.filter((p) => p.kind === 'seance').map((p) => p.date)
    expect(new Set(dates).size).toBe(dates.length)
  })
})

describe('Accomplissements', () => {
  it('débloque « Premier pas » après une séance', () => {
    const s = fakeSession(new Date(), [{ exerciseId: 'chest_press', sets: [{ done: true, weight: 10, reps: 10 }] }])
    expect(evaluateAchievements([s], 3)).toContain('premiere')
  })
})

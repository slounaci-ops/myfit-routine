import type { DayGoal, GoalId } from '../data/goals'
import { defaultDayGoal } from '../data/goals'
import type { Level } from '../data/types'
import type { Intensity, PlannedSession, SessionType } from '../db/models'
import { addDays, dayKey, fromDayKey, weekdayIndex } from '../lib/dates'

const LOWER_TYPES: SessionType[] = ['bas', 'fessiers_jambes']

/** Rotation des types de séances selon le nombre de séances et les objectifs */
export function sessionRotation(count: number, goals: GoalId[]): SessionType[] {
  const strength = goals.some((g) => ['renforcer', 'tonifier', 'fessiers', 'jambes', 'affiner'].includes(g))
  const base: Record<number, SessionType[]> = {
    1: ['full_body'],
    2: strength ? ['bas', 'haut'] : ['full_body', 'full_body'],
    3: ['bas', 'haut', 'full_body'],
    4: ['bas', 'haut', 'cardio', 'fessiers_jambes'],
    5: ['bas', 'haut', 'cardio', 'fessiers_jambes', 'mobilite'],
    6: ['bas', 'haut', 'cardio', 'fessiers_jambes', 'dos_posture', 'mobilite'],
    7: ['bas', 'haut', 'cardio', 'fessiers_jambes', 'dos_posture', 'mobilite', 'douce'],
  }
  const list = [...(base[Math.max(1, Math.min(7, count))] ?? base[3])]
  const replace = (from: SessionType, to: SessionType) => {
    const i = list.lastIndexOf(from)
    if (i >= 0) list[i] = to
  }
  if (goals.includes('fessiers')) replace('bas', 'fessiers_jambes')
  if ((goals.includes('endurance') || goals.includes('perte_poids')) && count >= 3 && !list.includes('cardio')) replace('full_body', 'cardio')
  if (goals.includes('posture') && count >= 3 && !list.includes('dos_posture')) replace(list.includes('full_body') ? 'full_body' : 'haut', 'dos_posture')
  if ((goals.includes('mobilite') || goals.includes('stress')) && count >= 4 && !list.includes('mobilite')) replace('cardio', 'mobilite')
  if (goals.includes('sangle') && count >= 4 && !list.includes('abdos')) replace('cardio', 'abdos')
  return list
}

/** Répartit les types en évitant deux séances « bas du corps » consécutives */
function arrange(types: SessionType[]): SessionType[] {
  const lower = types.filter((t) => LOWER_TYPES.includes(t))
  const other = types.filter((t) => !LOWER_TYPES.includes(t))
  const out: SessionType[] = []
  while (lower.length || other.length) {
    if (lower.length) out.push(lower.shift()!)
    if (other.length) out.push(other.shift()!)
  }
  return out
}

export interface WeekOptions {
  weekStart: Date // lundi
  trainingDays: number[] // 0 = lundi
  sessionsPerWeek: number
  goals: GoalId[]
  durationMin: number
  level: Level
  intensity?: Intensity
  week?: number
  label?: string
  addRestDays?: boolean
}

export function generateWeek(o: WeekOptions): PlannedSession[] {
  const days = [...new Set(o.trainingDays)].sort((a, b) => a - b)
  // Si moins de jours choisis que de séances souhaitées, on garde les jours choisis
  const count = Math.max(1, Math.min(days.length || o.sessionsPerWeek, o.sessionsPerWeek || days.length))
  const chosenDays = spreadDays(days.length ? days : [0, 2, 4], count)
  const types = arrange(sessionRotation(count, o.goals))
  const dg: DayGoal = defaultDayGoal(o.goals)
  const out: PlannedSession[] = []
  chosenDays.forEach((wd, i) => {
    const type = types[i % types.length]
    out.push({
      id: `pl_${dayKey(addDays(o.weekStart, wd))}_${Math.random().toString(36).slice(2, 7)}`,
      date: dayKey(addDays(o.weekStart, wd)),
      kind: 'seance',
      type,
      durationMin: o.durationMin,
      intensity: o.intensity ?? (o.level === 'debutant' ? 'douce' : 'moderee'),
      dayGoal: type === 'cardio' ? 'endurance' : type === 'mobilite' || type === 'douce' ? 'mobilite' : dg,
      week: o.week,
      label: o.label,
    })
  })
  if (o.addRestDays !== false) {
    for (let wd = 0; wd < 7; wd++) {
      if (chosenDays.includes(wd)) continue
      out.push({
        id: `rp_${dayKey(addDays(o.weekStart, wd))}_${Math.random().toString(36).slice(2, 7)}`,
        date: dayKey(addDays(o.weekStart, wd)),
        kind: 'repos',
        type: 'douce',
        durationMin: 0,
        intensity: 'douce',
        dayGoal: 'detente',
        week: o.week,
        label: o.label,
      })
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/** Sélectionne `count` jours parmi ceux disponibles en les espaçant au mieux */
export function spreadDays(days: number[], count: number): number[] {
  if (count >= days.length) return days
  const out: number[] = []
  const step = days.length / count
  for (let i = 0; i < count; i++) out.push(days[Math.floor(i * step)])
  return [...new Set(out)]
}

export const FOUR_WEEK_LABELS = [
  'Semaine 1 · Mise en route',
  'Semaine 2 · Progression',
  'Semaine 3 · Consolidation',
  'Semaine 4 · Semaine allégée',
]

/** Programme progressif de 4 semaines : intensité qui monte doucement puis semaine allégée */
export function generateFourWeeks(o: Omit<WeekOptions, 'week' | 'label' | 'intensity'>): PlannedSession[] {
  const intensities: Intensity[] =
    o.level === 'debutant' ? ['douce', 'douce', 'moderee', 'douce'] : o.level === 'avance' ? ['moderee', 'moderee', 'soutenue', 'douce'] : ['douce', 'moderee', 'moderee', 'douce']
  const out: PlannedSession[] = []
  for (let w = 0; w < 4; w++) {
    out.push(
      ...generateWeek({
        ...o,
        weekStart: addDays(o.weekStart, w * 7),
        intensity: intensities[w],
        week: w + 1,
        label: FOUR_WEEK_LABELS[w],
        durationMin: w === 3 ? Math.max(20, o.durationMin - 15) : o.durationMin,
      }),
    )
  }
  return out
}

/**
 * Adapte le planning aux disponibilités : les séances passées non réalisées sont
 * déplacées sur le prochain jour d'entraînement libre de la semaine (sans jamais
 * « doubler » une journée). S'il n'y a plus de place, la séance est simplement
 * retirée : aucune pénalité, aucun rattrapage forcé.
 */
export function adaptPlanning(
  planned: PlannedSession[],
  today: Date,
  trainingDays: number[],
): { updated: PlannedSession[]; removed: PlannedSession[]; moved: PlannedSession[] } {
  const todayKey = dayKey(today)
  const missed = planned.filter((p) => p.kind === 'seance' && !p.completedSessionId && p.date < todayKey)
  const keep = planned.filter((p) => !missed.includes(p))
  const moved: PlannedSession[] = []
  const removed: PlannedSession[] = []
  for (const m of missed) {
    let target: string | undefined
    for (let i = 0; i < 7; i++) {
      const d = addDays(today, i)
      const k = dayKey(d)
      const busy = keep.some((p) => p.date === k && p.kind === 'seance') || moved.some((p) => p.date === k)
      if (busy) continue
      if (trainingDays.length && !trainingDays.includes(weekdayIndex(d))) continue
      target = k
      break
    }
    if (target) {
      // On retire un éventuel jour de repos à cette date
      const idx = keep.findIndex((p) => p.date === target && p.kind === 'repos')
      if (idx >= 0) keep.splice(idx, 1)
      moved.push({ ...m, date: target })
    } else removed.push(m)
  }
  const updated = [...keep, ...moved].sort((a, b) => a.date.localeCompare(b.date))
  return { updated, removed, moved }
}

export function isPast(p: PlannedSession, today = new Date()) {
  return fromDayKey(p.date) < fromDayKey(dayKey(today))
}

import { defaultDayGoal } from '../data/goals'
import { generateSession, TYPE_ZONES, type GenContext, type GenInput } from '../engine/generator'
import { muscleFatigue, lastWorked } from '../engine/recovery'
import type { CompletedSession, PlannedSession, Profile, SessionPlan, SessionType } from '../db/models'

export function genContext(profile: Profile, sessions: CompletedSession[], extra: Partial<GenContext> = {}): GenContext {
  return {
    level: profile.level,
    avoided: profile.avoidedExercises,
    liked: [...profile.likedExercises, ...profile.favoriteExercises],
    history: sessions,
    priority: profile.priorityZones,
    ...extra,
  }
}

export function quickGenerate(profile: Profile, sessions: CompletedSession[], o: Partial<GenInput> & { type: SessionType }): SessionPlan {
  return generateSession(
    {
      durationMin: profile.avgDuration,
      zones: [],
      dayGoal: o.type === 'cardio' ? 'endurance' : o.type === 'mobilite' ? 'mobilite' : defaultDayGoal(profile.goals),
      energy: 2,
      intensity: profile.level === 'debutant' ? 'douce' : 'moderee',
      equipment: profile.availableEquipment,
      ...o,
    },
    genContext(profile, sessions),
  )
}

export function planFromPlanned(profile: Profile, sessions: CompletedSession[], p: PlannedSession): SessionPlan {
  const plan = quickGenerate(profile, sessions, { type: p.type, durationMin: p.durationMin, intensity: p.intensity, dayGoal: p.dayGoal })
  if (p.label) plan.notes.unshift(p.label)
  return plan
}

/** Suggestion de séance selon la récupération et les zones les moins travaillées récemment */
export function suggestType(profile: Profile, sessions: CompletedSession[], now = new Date()): { type: SessionType; reason: string } {
  const last = sessions[0]
  const hoursSince = last ? (now.getTime() - new Date(last.endedAt).getTime()) / 3_600_000 : Infinity
  if (last && hoursSince < 20 && (last.feeling === 'tres_fatiguee' || last.feeling === 'douleur')) {
    return { type: 'mobilite', reason: 'Vous étiez fatiguée lors de votre dernière séance : un moment de mobilité vous fera du bien.' }
  }
  const fatigue = muscleFatigue(sessions, now)
  const worked = lastWorked(sessions)
  const candidates: SessionType[] = ['bas', 'haut', 'full_body', 'dos_posture', 'fessiers_jambes', 'abdos']
  if (profile.goals.includes('endurance') || profile.goals.includes('perte_poids')) candidates.push('cardio')
  if (profile.goals.includes('mobilite') || profile.goals.includes('stress')) candidates.push('mobilite')
  let best: { type: SessionType; score: number } = { type: 'full_body', score: -Infinity }
  for (const t of candidates) {
    const zones = TYPE_ZONES[t]
    const avgF = zones.reduce((a, z) => a + fatigue[z], 0) / zones.length
    const days = zones.reduce((a, z) => a + (worked[z] ? Math.min(7, (now.getTime() - new Date(worked[z]!).getTime()) / 86_400_000) : 7), 0) / zones.length
    let score = days - avgF * 8
    if (profile.priorityZones.some((z) => zones.includes(z))) score += 1.2
    if (t === 'fessiers_jambes' && profile.goals.includes('fessiers')) score += 1
    if (t === 'dos_posture' && profile.goals.includes('posture')) score += 1
    if (t === 'abdos' && profile.goals.includes('sangle')) score += 0.8
    if (t === 'full_body' && !sessions.length) score += 5
    if (score > best.score) best = { type: t, score }
  }
  const reason = !sessions.length
    ? 'Idéale pour commencer en douceur et découvrir les machines.'
    : 'Ces zones ont eu le temps de récupérer depuis vos dernières séances.'
  return { type: best.type, reason }
}

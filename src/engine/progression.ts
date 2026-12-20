import { EQUIPMENT } from '../data/equipment'
import { getExercise } from '../data/exercises'
import type { CompletedSession, Difficulty4, ExerciseLog, SetLog } from '../db/models'

export interface LastPerformance {
  date: string
  sessionId: string
  sets: SetLog[]
  feedback?: Difficulty4
  painReported?: boolean
  target: ExerciseLog['target']
  maxWeight?: number
  totalReps: number
  maxDuration?: number
}

/** Historique des performances d'un exercice, du plus récent au plus ancien */
export function exerciseHistory(exerciseId: string, sessions: CompletedSession[]): LastPerformance[] {
  const out: LastPerformance[] = []
  const sorted = [...sessions].sort((a, b) => b.date.localeCompare(a.date))
  for (const s of sorted) {
    for (const log of s.exercises) {
      if (log.exerciseId !== exerciseId || log.skipped) continue
      const done = log.sets.filter((x) => x.done)
      if (!done.length) continue
      const weights = done.map((x) => x.weight).filter((w): w is number => typeof w === 'number' && w > 0)
      const durations = done.map((x) => x.durationSec).filter((d): d is number => typeof d === 'number')
      out.push({
        date: s.date,
        sessionId: s.id,
        sets: done,
        feedback: log.feedback,
        painReported: log.painReported,
        target: log.target,
        maxWeight: weights.length ? Math.max(...weights) : undefined,
        totalReps: done.reduce((a, b) => a + (b.reps ?? 0), 0),
        maxDuration: durations.length ? Math.max(...durations) : undefined,
      })
    }
  }
  return out
}

export function lastPerformance(exerciseId: string, sessions: CompletedSession[]): LastPerformance | undefined {
  return exerciseHistory(exerciseId, sessions)[0]
}

export type SuggestionKind = 'premiere' | 'augmenter' | 'garder' | 'alleger' | 'repetitions' | 'duree'

export interface Suggestion {
  kind: SuggestionKind
  weight?: number
  text: string
}

function roundTo(n: number, step: number): number {
  if (!step) return Math.round(n * 2) / 2
  return Math.round(n / step) * step
}

/**
 * Suggestion prudente pour la prochaine séance.
 * Ne propose une augmentation que si toutes les séries ont atteint le haut de la
 * fourchette ET que le ressenti n'était ni « difficile » ni « trop difficile ».
 * Il ne s'agit jamais d'une obligation.
 */
export function suggestNext(exerciseId: string, sessions: CompletedSession[]): Suggestion {
  const ex = getExercise(exerciseId)
  const hist = exerciseHistory(exerciseId, sessions)
  const last = hist[0]
  if (!ex) return { kind: 'garder', text: '' }

  if (!last) {
    if (ex.timeBased) {
      return { kind: 'premiere', text: 'Première fois : allez à votre rythme, vous pouvez vous arrêter avant la fin du temps.' }
    }
    if (EQUIPMENT[ex.equipment].kind === 'sans_materiel') {
      return { kind: 'premiere', text: 'Première fois : concentrez-vous sur la qualité du mouvement.' }
    }
    return {
      kind: 'premiere',
      text: 'Première fois : choisissez une charge qui vous permet de réaliser toutes les répétitions proprement, en gardant 2 à 3 répétitions « en réserve ». Il n’y a pas de bon poids universel.',
    }
  }

  const fb = last.feedback
  const tooHard = fb === 'trop_difficile' || last.painReported

  if (ex.timeBased) {
    const d = last.maxDuration ?? last.target.timeSec ?? 30
    if (tooHard) return { kind: 'duree', text: `La dernière fois c’était exigeant : gardez ${d} s ou moins, sans forcer.` }
    if (ex.category === 'gainage' && (fb === 'trop_facile' || fb === 'adapte')) {
      return { kind: 'duree', text: `Dernière fois : ${d} s. Si vous vous sentez bien, vous pourriez tenir ${d + 5} s.` }
    }
    return { kind: 'duree', text: `Dernière fois : ${Math.round(d / 60) >= 1 ? Math.round(d / 60) + ' min' : d + ' s'}.` }
  }

  const step = EQUIPMENT[ex.equipment].loadStep || 1
  const w = last.maxWeight
  const allTop = last.sets.length >= last.target.sets && last.sets.every((x) => (x.reps ?? 0) >= last.target.repsMax)
  const someLow = last.sets.some((x) => (x.reps ?? 0) < last.target.repsMin)

  if (w === undefined) {
    if (tooHard) return { kind: 'garder', text: 'La dernière fois était difficile : gardez une version plus simple ou moins de répétitions.' }
    if (allTop && fb !== 'difficile') return { kind: 'repetitions', text: 'Vous avez atteint toutes vos répétitions : vous pourriez en ajouter 1 ou 2 si vous le sentez.' }
    return { kind: 'garder', text: 'Gardez le même objectif de répétitions, en soignant la technique.' }
  }

  if (tooHard || (someLow && fb !== 'trop_facile')) {
    const lighter = Math.max(0, roundTo(w * 0.9, step))
    return {
      kind: 'alleger',
      weight: lighter === w ? Math.max(0, w - step) : lighter,
      text: `La dernière séance était exigeante. Vous pourriez alléger à ${fmt(lighter === w ? Math.max(0, w - step) : lighter)} pour retrouver du confort — ou garder ${fmt(w)} si vous vous sentez en forme.`,
    }
  }

  if (fb === 'difficile') {
    return { kind: 'garder', weight: w, text: `Gardez ${fmt(w)} : la dernière fois était difficile, c’est la bonne charge pour progresser sereinement.` }
  }

  // Sans ressenti renseigné, on demande deux séances réussies d'affilée
  const confirmed = fb === 'adapte' || fb === 'trop_facile' || (hist[1] && hist[1].maxWeight === w && hist[1].sets.every((x) => (x.reps ?? 0) >= hist[1].target.repsMax))

  if (allTop && confirmed) {
    const pct = fb === 'trop_facile' ? 0.1 : 0.05
    const inc = Math.max(step, Math.min(roundTo(w * pct, step), roundTo(w * 0.1, step) || step))
    const next = roundTo(w + inc, step)
    return {
      kind: 'augmenter',
      weight: next,
      text: `Toutes vos répétitions sont réussies 👏 Si vous vous sentez bien, vous pourriez essayer ${fmt(next)}. Garder ${fmt(w)} est très bien aussi.`,
    }
  }

  return { kind: 'garder', weight: w, text: `Gardez ${fmt(w)} et visez le haut de la fourchette de répétitions.` }
}

function fmt(n: number) {
  return `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} kg`
}

/** Comparaison avec la séance précédente pour le bilan */
export function compareWithPrevious(session: CompletedSession, sessions: CompletedSession[]): { exerciseId: string; text: string }[] {
  const previous = sessions.filter((s) => s.id !== session.id && s.date < session.date)
  const out: { exerciseId: string; text: string }[] = []
  for (const log of session.exercises) {
    const ex = getExercise(log.exerciseId)
    if (!ex || log.skipped) continue
    const done = log.sets.filter((x) => x.done)
    if (!done.length) continue
    const prev = lastPerformance(log.exerciseId, previous)
    if (!prev) {
      out.push({ exerciseId: ex.id, text: `Première fois sur « ${ex.nameFr} » 🌱` })
      continue
    }
    const weights = done.map((x) => x.weight ?? 0)
    const maxW = Math.max(...weights)
    const reps = done.reduce((a, b) => a + (b.reps ?? 0), 0)
    if (prev.maxWeight && maxW > prev.maxWeight) {
      out.push({ exerciseId: ex.id, text: `${ex.nameFr} : ${fmt(prev.maxWeight)} → ${fmt(maxW)}` })
    } else if (!ex.timeBased && prev.maxWeight === (maxW || undefined) && reps > prev.totalReps) {
      out.push({ exerciseId: ex.id, text: `${ex.nameFr} : +${reps - prev.totalReps} répétitions au total` })
    } else if (ex.timeBased) {
      const d = Math.max(...done.map((x) => x.durationSec ?? 0))
      if (prev.maxDuration && d > prev.maxDuration + 2) out.push({ exerciseId: ex.id, text: `${ex.nameFr} : ${prev.maxDuration} s → ${d} s` })
    }
  }
  return out
}

import type { Exercise, EquipmentId, MuscleId } from '../types'
import { LEG_EXERCISES } from './legs'
import { UPPER_EXERCISES } from './upper'
import { CORE_EXERCISES, CARDIO_EXERCISES, MOBILITY_EXERCISES } from './core-cardio-mobility'

export const EXERCISES: Exercise[] = [
  ...LEG_EXERCISES,
  ...UPPER_EXERCISES,
  ...CORE_EXERCISES,
  ...CARDIO_EXERCISES,
  ...MOBILITY_EXERCISES,
]

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]))

export function getExercise(id: string): Exercise | undefined {
  return BY_ID.get(id)
}

export function exerciseEquipment(ex: Exercise): EquipmentId[] {
  return [ex.equipment, ...(ex.extraEquipment ?? [])]
}

export function worksMuscle(ex: Exercise, m: MuscleId, includeSecondary = false) {
  return ex.primary.includes(m) || (includeSecondary && ex.secondary.includes(m))
}

export const CATEGORY_LABEL: Record<Exercise['category'], string> = {
  force: 'Renforcement',
  cardio: 'Cardio',
  gainage: 'Abdos & gainage',
  echauffement: 'Échauffement',
  etirement: 'Étirement',
}

export const DIFFICULTY_LABEL: Record<1 | 2 | 3, string> = {
  1: 'Facile',
  2: 'Intermédiaire',
  3: 'Avancé',
}

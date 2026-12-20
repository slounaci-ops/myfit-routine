export type GoalId =
  | 'remise_forme'
  | 'endurance'
  | 'tonifier'
  | 'renforcer'
  | 'affiner'
  | 'perte_poids'
  | 'fessiers'
  | 'jambes'
  | 'sangle'
  | 'posture'
  | 'mobilite'
  | 'stress'
  | 'entretien'
  | 'bien_etre'

export const GOALS: { id: GoalId; label: string; emoji: string }[] = [
  { id: 'remise_forme', label: 'Me remettre en forme', emoji: '🌱' },
  { id: 'endurance', label: 'Améliorer mon endurance', emoji: '🫁' },
  { id: 'tonifier', label: 'Me tonifier', emoji: '✨' },
  { id: 'renforcer', label: 'Renforcer mes muscles', emoji: '💪' },
  { id: 'affiner', label: 'Affiner ma silhouette', emoji: '🌿' },
  { id: 'perte_poids', label: 'Accompagner une perte de poids', emoji: '🚶‍♀️' },
  { id: 'fessiers', label: 'Travailler mes fessiers', emoji: '🍑' },
  { id: 'jambes', label: 'Renforcer mes jambes', emoji: '🦵' },
  { id: 'sangle', label: 'Renforcer ma sangle abdominale', emoji: '🎯' },
  { id: 'posture', label: 'Améliorer ma posture', emoji: '🧍‍♀️' },
  { id: 'mobilite', label: 'Améliorer ma mobilité', emoji: '🤸‍♀️' },
  { id: 'stress', label: 'Réduire mon stress', emoji: '🧘‍♀️' },
  { id: 'entretien', label: 'Entretenir ma condition physique', emoji: '🔄' },
  { id: 'bien_etre', label: 'Me sentir mieux dans mon corps', emoji: '💜' },
]

export const GOAL_LABEL = Object.fromEntries(GOALS.map((g) => [g.id, g.label])) as Record<GoalId, string>

/** Objectif de la séance du jour (questionnaire avant séance) */
export type DayGoal = 'tonification' | 'force' | 'endurance' | 'mobilite' | 'detente'

export const DAY_GOALS: { id: DayGoal; label: string; hint: string }[] = [
  { id: 'tonification', label: 'Tonifier', hint: 'Séries de 12 à 15 répétitions, récupération courte' },
  { id: 'force', label: 'Me renforcer', hint: 'Séries de 8 à 12 répétitions, charges un peu plus lourdes' },
  { id: 'endurance', label: 'Endurance & cardio', hint: 'Plus de cardio, rythme soutenu mais confortable' },
  { id: 'mobilite', label: 'Mobilité', hint: 'Plus d’amplitude et d’étirements' },
  { id: 'detente', label: 'Me détendre', hint: 'Séance douce, sans pression' },
]

/** Convertit les objectifs du profil en objectif de séance par défaut */
export function defaultDayGoal(goals: GoalId[]): DayGoal {
  if (goals.includes('renforcer') || goals.includes('fessiers') || goals.includes('jambes')) return 'force'
  if (goals.includes('endurance') || goals.includes('perte_poids')) return 'endurance'
  if (goals.includes('mobilite') || goals.includes('posture')) return 'mobilite'
  if (goals.includes('stress')) return 'detente'
  return 'tonification'
}

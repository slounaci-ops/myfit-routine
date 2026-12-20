import type { EquipmentId, Level, MuscleId } from '../data/types'
import type { DayGoal, GoalId } from '../data/goals'

export type SessionType =
  | 'full_body'
  | 'haut'
  | 'bas'
  | 'fessiers_jambes'
  | 'dos_posture'
  | 'abdos'
  | 'cardio'
  | 'renforcement'
  | 'mobilite'
  | 'douce'
  | 'personnalisee'

export type Energy = 1 | 2 | 3
export type Intensity = 'douce' | 'moderee' | 'soutenue'
export type Phase = 'echauffement' | 'principal' | 'cardio' | 'retour'
export type Difficulty4 = 'trop_facile' | 'adapte' | 'difficile' | 'trop_difficile'
export type Feeling = 'tres_bien' | 'bien' | 'fatiguee' | 'tres_fatiguee' | 'douleur'

export type BodyMetric = 'poids' | 'mensurations' | 'photos' | 'energie' | 'sommeil' | 'humeur'

export interface Profile {
  id: 'me'
  onboarded: boolean
  firstName: string
  age?: number
  heightCm?: number
  weightKg?: number
  level: Level
  gymExperience: 'jamais' | 'moins_6_mois' | '6_24_mois' | 'plus_2_ans'
  sessionsPerWeek: number
  avgDuration: number
  goals: GoalId[]
  priorityZones: MuscleId[]
  likedExercises: string[]
  avoidedExercises: string[]
  favoriteExercises: string[]
  limitations: string
  availableEquipment: EquipmentId[]
  trainingDays: number[] // 0 = lundi … 6 = dimanche
  // Préférences
  theme: 'clair' | 'sombre' | 'systeme'
  beginnerMode: boolean
  sound: boolean
  vibration: boolean
  keepAwake: boolean
  defaultRestSec: number
  bodyTrackingEnabled: boolean
  /** Mesures suivies dans l'espace corporel (toutes facultatives) */
  bodyMetrics: BodyMetric[]
  createdAt: string
}

export interface PlanItem {
  uid: string
  exerciseId: string
  phase: Phase
  sets: number
  repsMin: number
  repsMax: number
  /** Pour les exercices en temps : durée d'une série en secondes */
  timeSec?: number
  restSec: number
  /** Durée estimée de l'exercice (minutes) */
  estMin: number
  note?: string
}

export interface SessionPlan {
  id: string
  title: string
  type: SessionType
  durationMin: number
  zones: MuscleId[]
  dayGoal: DayGoal
  energy: Energy
  intensity: Intensity
  items: PlanItem[]
  createdAt: string
  /** Messages d'explication du générateur (récupération, ajustements…) */
  notes: string[]
  /** Matériel utilisé pour la génération (pour régénérer à l'identique) */
  equipment?: EquipmentId[]
}

export interface SetLog {
  weight?: number
  reps?: number
  durationSec?: number
  /** Pour le cardio : niveau / vitesse / résistance libre */
  level?: number
  done: boolean
}

export interface ExerciseLog {
  uid: string
  exerciseId: string
  phase: Phase
  target: { sets: number; repsMin: number; repsMax: number; timeSec?: number; restSec: number }
  sets: SetLog[]
  feedback?: Difficulty4
  skipped?: boolean
  painReported?: boolean
}

export interface CompletedSession {
  id: string
  date: string // ISO de début
  endedAt: string
  durationSec: number
  title: string
  type: SessionType
  zones: MuscleId[]
  intensity: Intensity
  energy: Energy
  dayGoal: DayGoal
  exercises: ExerciseLog[]
  feeling?: Feeling
  painExerciseId?: string
  note?: string
  plan: SessionPlan
  plannedId?: string
}

export interface ActiveSession {
  id: 'current'
  plan: SessionPlan
  logs: ExerciseLog[]
  currentIndex: number
  startedAt: number
  /** Temps cumulé en pause (ms) */
  pausedMs: number
  pausedAt?: number
  restEndsAt?: number
  restTotalSec?: number
  /** Temps de repos restant au moment de la pause (ms) */
  restRemainingMs?: number
  plannedId?: string
  updatedAt: number
}

export interface Template {
  id: string
  name: string
  plan: SessionPlan
  favorite: boolean
  createdAt: string
  lastUsedAt?: string
}

export interface PlannedSession {
  id: string
  date: string // YYYY-MM-DD
  kind: 'seance' | 'repos'
  type: SessionType
  durationMin: number
  intensity: Intensity
  dayGoal: DayGoal
  week?: number
  label?: string
  completedSessionId?: string
  templateId?: string
}

export interface BodyEntry {
  id: string
  date: string // YYYY-MM-DD
  weightKg?: number
  waistCm?: number
  hipsCm?: number
  thighCm?: number
  armCm?: number
  energy?: number // 1..5
  sleepHours?: number
  mood?: number // 1..5
  photoId?: string
  note?: string
}

export interface Photo {
  id: string
  kind: 'machine' | 'progression'
  equipmentId?: EquipmentId
  date: string
  blob: Blob
}

export interface Achievement {
  id: string
  unlockedAt: string
}

export interface KV {
  key: string
  value: unknown
}

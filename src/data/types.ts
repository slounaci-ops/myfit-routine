export type MuscleId =
  | 'epaules'
  | 'biceps'
  | 'triceps'
  | 'pectoraux'
  | 'abdominaux'
  | 'obliques'
  | 'dos'
  | 'lombaires'
  | 'fessiers'
  | 'quadriceps'
  | 'ischios'
  | 'adducteurs'
  | 'abducteurs'
  | 'mollets'

export type EquipmentId =
  | 'presse_cuisses'
  | 'leg_extension'
  | 'leg_curl_assis'
  | 'leg_curl_allonge'
  | 'machine_abducteurs'
  | 'machine_adducteurs'
  | 'hip_thrust'
  | 'glute_machine'
  | 'chest_press'
  | 'shoulder_press'
  | 'pec_deck'
  | 'tirage_vertical'
  | 'tirage_horizontal'
  | 'poulie'
  | 'smith'
  | 'banc'
  | 'halteres'
  | 'kettlebell'
  | 'machine_abdos'
  | 'chaise_romaine'
  | 'tapis_course'
  | 'elliptique'
  | 'velo'
  | 'rameur'
  | 'escalier'
  | 'tapis_sol'
  | 'poids_corps'

export type ExerciseCategory = 'force' | 'cardio' | 'gainage' | 'echauffement' | 'etirement'

export type MovementPattern =
  | 'squat'
  | 'presse'
  | 'charniere'
  | 'fente'
  | 'pont'
  | 'extension_jambe'
  | 'curl_jambe'
  | 'abduction'
  | 'adduction'
  | 'kickback'
  | 'pousse_horizontale'
  | 'pousse_verticale'
  | 'ecarte'
  | 'tirage_vertical'
  | 'tirage_horizontal'
  | 'curl_bras'
  | 'extension_triceps'
  | 'elevation_laterale'
  | 'crunch'
  | 'planche'
  | 'rotation'
  | 'marche'
  | 'pedalage'
  | 'rame'
  | 'mollets'
  | 'etirement'
  | 'mobilite'

export type Difficulty = 1 | 2 | 3

export interface Exercise {
  id: string
  nameFr: string
  nameEn: string
  equipment: EquipmentId
  /** Équipements complémentaires (ex. banc + haltères) */
  extraEquipment?: EquipmentId[]
  category: ExerciseCategory
  pattern: MovementPattern
  primary: MuscleId[]
  secondary: MuscleId[]
  difficulty: Difficulty
  /** Mouvement exécuté en temps (gainage, cardio, étirements) plutôt qu'en répétitions */
  timeBased?: boolean
  defaultTimeSec?: number
  unilateral?: boolean
  /** Exercice polyarticulaire (placé en début de séance) */
  compound?: boolean
  lowImpact?: boolean
  setup: string
  start: string
  steps: string[]
  breathing: string
  mistakes: string[]
  precautions: string[]
  alternatives: string[]
  beginnerTip?: string
}

export type Level = 'debutant' | 'intermediaire' | 'avance'

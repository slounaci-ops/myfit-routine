import type { EquipmentId } from './types'

export type EquipmentKind = 'machine_guidee' | 'charge_libre' | 'poulie' | 'cardio' | 'sans_materiel'

export interface Equipment {
  id: EquipmentId
  label: string
  labelEn: string
  kind: EquipmentKind
  /** Plus petit incrément de charge généralement disponible (kg) */
  loadStep: number
  description: string
}

export const EQUIPMENT: Record<EquipmentId, Equipment> = {
  presse_cuisses: { id: 'presse_cuisses', label: 'Presse à cuisses', labelEn: 'Leg press', kind: 'machine_guidee', loadStep: 5, description: 'Machine inclinée où l’on pousse une plateforme avec les pieds.' },
  leg_extension: { id: 'leg_extension', label: 'Leg extension', labelEn: 'Leg extension', kind: 'machine_guidee', loadStep: 2.5, description: 'Machine assise pour tendre les jambes contre un boudin.' },
  leg_curl_assis: { id: 'leg_curl_assis', label: 'Leg curl assis', labelEn: 'Seated leg curl', kind: 'machine_guidee', loadStep: 2.5, description: 'Machine assise pour plier les genoux contre un boudin.' },
  leg_curl_allonge: { id: 'leg_curl_allonge', label: 'Leg curl allongé', labelEn: 'Lying leg curl', kind: 'machine_guidee', loadStep: 2.5, description: 'Machine où l’on est allongé sur le ventre pour plier les genoux.' },
  machine_abducteurs: { id: 'machine_abducteurs', label: 'Machine abducteurs', labelEn: 'Hip abduction machine', kind: 'machine_guidee', loadStep: 2.5, description: 'Machine assise pour écarter les cuisses.' },
  machine_adducteurs: { id: 'machine_adducteurs', label: 'Machine adducteurs', labelEn: 'Hip adduction machine', kind: 'machine_guidee', loadStep: 2.5, description: 'Machine assise pour rapprocher les cuisses.' },
  hip_thrust: { id: 'hip_thrust', label: 'Machine hip thrust', labelEn: 'Hip thrust machine', kind: 'machine_guidee', loadStep: 5, description: 'Machine où l’on pousse les hanches vers le haut, dos appuyé.' },
  glute_machine: { id: 'glute_machine', label: 'Glute machine', labelEn: 'Glute kickback machine', kind: 'machine_guidee', loadStep: 2.5, description: 'Machine pour pousser une jambe vers l’arrière.' },
  chest_press: { id: 'chest_press', label: 'Chest press', labelEn: 'Chest press machine', kind: 'machine_guidee', loadStep: 2.5, description: 'Machine assise pour pousser des poignées devant soi.' },
  shoulder_press: { id: 'shoulder_press', label: 'Shoulder press', labelEn: 'Shoulder press machine', kind: 'machine_guidee', loadStep: 2.5, description: 'Machine assise pour pousser des poignées au-dessus de la tête.' },
  pec_deck: { id: 'pec_deck', label: 'Pec deck / Butterfly', labelEn: 'Pec deck', kind: 'machine_guidee', loadStep: 2.5, description: 'Machine assise pour rapprocher ou écarter les bras.' },
  tirage_vertical: { id: 'tirage_vertical', label: 'Tirage vertical', labelEn: 'Lat pulldown', kind: 'machine_guidee', loadStep: 2.5, description: 'Poste assis pour tirer une barre vers le haut de la poitrine.' },
  tirage_horizontal: { id: 'tirage_horizontal', label: 'Tirage horizontal', labelEn: 'Seated row', kind: 'machine_guidee', loadStep: 2.5, description: 'Poste assis pour tirer une poignée vers le ventre.' },
  poulie: { id: 'poulie', label: 'Poulie réglable', labelEn: 'Cable station', kind: 'poulie', loadStep: 2.5, description: 'Poste à câble dont la hauteur se règle, avec différentes poignées.' },
  smith: { id: 'smith', label: 'Smith machine', labelEn: 'Smith machine', kind: 'machine_guidee', loadStep: 2.5, description: 'Barre guidée sur des rails verticaux, avec crochets de sécurité.' },
  banc: { id: 'banc', label: 'Banc de musculation', labelEn: 'Adjustable bench', kind: 'charge_libre', loadStep: 1, description: 'Banc plat ou inclinable.' },
  halteres: { id: 'halteres', label: 'Haltères', labelEn: 'Dumbbells', kind: 'charge_libre', loadStep: 1, description: 'Poids libres tenus dans chaque main.' },
  kettlebell: { id: 'kettlebell', label: 'Kettlebell', labelEn: 'Kettlebell', kind: 'charge_libre', loadStep: 2, description: 'Boule lestée avec une poignée (zone fonctionnelle).' },
  machine_abdos: { id: 'machine_abdos', label: 'Machine à abdominaux', labelEn: 'Ab crunch machine', kind: 'machine_guidee', loadStep: 2.5, description: 'Machine assise pour enrouler le buste.' },
  chaise_romaine: { id: 'chaise_romaine', label: 'Banc à lombaires', labelEn: 'Back extension bench', kind: 'machine_guidee', loadStep: 1, description: 'Banc incliné à 45° pour les extensions du dos (chaise romaine).' },
  tapis_course: { id: 'tapis_course', label: 'Tapis de course', labelEn: 'Treadmill', kind: 'cardio', loadStep: 0, description: 'Pour marcher ou courir, avec inclinaison réglable.' },
  elliptique: { id: 'elliptique', label: 'Vélo elliptique', labelEn: 'Elliptical trainer', kind: 'cardio', loadStep: 0, description: 'Cardio sans impact, bras et jambes.' },
  velo: { id: 'velo', label: 'Vélo', labelEn: 'Stationary bike', kind: 'cardio', loadStep: 0, description: 'Vélo droit ou semi-allongé.' },
  rameur: { id: 'rameur', label: 'Rameur', labelEn: 'Rowing machine', kind: 'cardio', loadStep: 0, description: 'Cardio complet en mouvement de rame.' },
  escalier: { id: 'escalier', label: 'StairMaster / escalier', labelEn: 'Stair climber', kind: 'cardio', loadStep: 0, description: 'Escalier mécanique sans fin.' },
  tapis_sol: { id: 'tapis_sol', label: 'Tapis de sol', labelEn: 'Exercise mat', kind: 'sans_materiel', loadStep: 0, description: 'Tapis pour le gainage et les étirements.' },
  poids_corps: { id: 'poids_corps', label: 'Poids du corps', labelEn: 'Bodyweight', kind: 'sans_materiel', loadStep: 0, description: 'Aucun matériel nécessaire.' },
}

export const EQUIPMENT_IDS = Object.keys(EQUIPMENT) as EquipmentId[]

/** Matériel toujours considéré comme disponible */
export const ALWAYS_AVAILABLE: EquipmentId[] = ['poids_corps', 'tapis_sol']

export const EQUIPMENT_KIND_LABEL: Record<EquipmentKind, string> = {
  machine_guidee: 'Machines guidées',
  charge_libre: 'Poids libres',
  poulie: 'Poulies',
  cardio: 'Cardio',
  sans_materiel: 'Sans matériel',
}

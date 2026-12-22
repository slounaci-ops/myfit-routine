import type { Activity, Profile } from '../db/models'

export const ACTIVITY: Record<Activity, { label: string; hint: string; factor: number }> = {
  sedentaire: { label: 'Sédentaire', hint: 'Travail assis, peu de marche', factor: 1.2 },
  leger: { label: 'Légèrement active', hint: '1 à 3 séances par semaine', factor: 1.375 },
  modere: { label: 'Active', hint: '3 à 5 séances par semaine', factor: 1.55 },
  actif: { label: 'Très active', hint: '6 à 7 séances par semaine', factor: 1.725 },
  tres_actif: { label: 'Extrêmement active', hint: 'Travail physique + sport quotidien', factor: 1.9 },
}

export interface Targets {
  kcal: number
  p: number
  c: number
  f: number
  fiber: number
  complete: boolean
  bmr?: number
  tdee?: number
  manual: boolean
  explanation: string[]
}

const TRAINING_BONUS_KCAL = 150

/**
 * Objectifs journaliers : métabolisme de base (Mifflin-St Jeor) × niveau d'activité,
 * ajusté selon l'objectif. Déficit volontairement modéré (10 à 15 %) et jamais en
 * dessous d'un plancher de sécurité.
 */
export function computeTargets(p: Profile, training = false): Targets {
  const explanation: string[] = []
  const fiber = p.sex === 'homme' ? 30 : 25
  if (p.manual && p.manual.kcal > 0) {
    const bonus = training && p.trainingBoost ? TRAINING_BONUS_KCAL : 0
    return { ...p.manual, kcal: p.manual.kcal + bonus, c: p.manual.c + bonus / 4, fiber, complete: true, manual: true, explanation: ['Objectifs saisis manuellement.'] }
  }
  const complete = !!(p.sex && p.age && p.heightCm && p.weightKg)
  const weight = p.weightKg ?? (p.sex === 'homme' ? 75 : 62)
  const height = p.heightCm ?? (p.sex === 'homme' ? 176 : 164)
  const age = p.age ?? 30
  const sexAdj = p.sex === 'homme' ? 5 : -161
  const bmr = 10 * weight + 6.25 * height - 5 * age + sexAdj
  const tdee = bmr * ACTIVITY[p.activity].factor
  let kcal = tdee
  if (p.goal === 'perte') {
    const pct = p.pace === 'moderee' ? 0.15 : 0.1
    kcal = tdee * (1 - pct)
    explanation.push(`Déficit doux de ${Math.round(pct * 100)} % pour une perte progressive, sans frustration.`)
  } else if (p.goal === 'muscle') {
    kcal = tdee * 1.08
    explanation.push('Léger surplus (+8 %) pour accompagner la prise de muscle.')
  } else explanation.push('Apport d’entretien : il couvre vos dépenses estimées.')
  const floor = p.sex === 'homme' ? 1500 : 1200
  if (kcal < Math.max(floor, bmr)) {
    kcal = Math.max(floor, bmr)
    explanation.push('L’objectif a été relevé pour ne jamais descendre sous votre métabolisme de base.')
  }
  if (training && p.trainingBoost) {
    kcal += TRAINING_BONUS_KCAL
    explanation.push(`Jour de sport : +${TRAINING_BONUS_KCAL} kcal, surtout en glucides, pour l’énergie et la récupération.`)
  }
  kcal = Math.round(kcal / 10) * 10
  const protPerKg = p.goal === 'maintien' ? 1.4 : 1.7
  const prot = Math.round(Math.min(weight * protPerKg, weight * 2.0, 180))
  const fat = Math.round(Math.max((kcal * 0.3) / 9, weight * 0.8))
  const carbs = Math.round(Math.max(100, (kcal - prot * 4 - fat * 9) / 4))
  explanation.unshift(
    `Métabolisme de base estimé : ${Math.round(bmr)} kcal (formule de Mifflin-St Jeor). Avec votre activité : ${Math.round(tdee)} kcal.`,
  )
  explanation.push(`Protéines : ${protPerKg} g par kg pour préserver et renforcer les muscles. Lipides : environ 30 % de l’énergie. Glucides : le reste.`)
  if (!complete) explanation.unshift('Profil incomplet : ces objectifs sont des valeurs moyennes. Renseignez votre âge, taille et poids pour les personnaliser.')
  return { kcal, p: prot, c: carbs, f: fat, fiber, complete, bmr: Math.round(bmr), tdee: Math.round(tdee), manual: false, explanation }
}

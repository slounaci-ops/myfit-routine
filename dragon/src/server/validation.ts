import { z } from 'zod'
import { ROLES, CONFIRM_KEYS } from './validation-keys'
import { MODELS } from './ai'
import { RIGHTS } from '@/lib/constants'

export const password = z.string().min(10, '10 caractères au minimum').max(200)
export const userSchema = z.object({
  email: z.email('adresse email invalide').max(200).transform((v) => v.toLowerCase()), name: z.string().trim().min(1, 'nom obligatoire').max(120), role: z.enum(ROLES), password,
})
const s = z.string().max(400), long = z.string().max(20000), d = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'date invalide'), n = z.number().finite().min(0).max(1e8)
export const SETTINGS = {
  event: z.strictObject({
    nom: s.min(1, 'nom obligatoire'), dateDebut: d, dateFin: d, periode: s, ville: s, region: s, adresseLieu: s, salle: s, structure: s, statutJuridique: s, siret: s, adresseStructure: s,
    responsableNom: s, responsablePrenom: s, responsableFonction: s, telephone: s, email: z.union([z.literal(''), z.email('adresse email invalide')]), site: s, reseaux: long,
    logoStructureId: s, logoEvenementId: s, signatureId: s, participants: n, spectateurs: n, presentation: long, presentationMachida: long, programme: long, objectifs: long, zone: long,
    formule: z.enum(['samedi', 'weekend']), objectifSponsoring: n, confirmation: z.enum(CONFIRM_KEYS),
  }).refine((e) => !e.dateFin || !e.dateDebut || e.dateFin >= e.dateDebut, { message: 'la date de fin précède la date de début', path: ['dateFin'] }).refine((e) => !e.siret || /^\d{14}$/.test(e.siret.replace(/\s/g, '')), { message: '14 chiffres attendus', path: ['siret'] }),
  app: z.strictObject({
    followupDays: z.array(z.number().int().min(1).max(365)).max(6), aiMonthlyBudgetUsd: n, cacheDays: z.number().int().min(0).max(365), openingBalance: z.number().finite(),
    budgetFormula: z.enum(['samedi', 'weekend']), model: z.string().refine((m) => m in MODELS, 'modèle inconnu'),
  }),
  rights: z.record(z.string().refine((k) => RIGHTS.some(([r]) => r === k), 'droit inconnu'), z.boolean()),
} as const

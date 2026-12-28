import { eventDate, euro, type EventInfo } from './event'
import { PARTNERSHIP_TYPES, RIGHTS, label } from './constants'
import type { FieldMeta, OfferPerk } from './types'

export type GenPartner = {
  name: string; category: string; sector: string; address: string; postalCode: string; city: string; country: string; website: string
  phone: string; email: string; sportsHistory: string; relevance: string; pitch: string; partnershipType: string; request: string; counterparts: string
  amountRequested: number; inKindRequested: number; status: string; notes: string; meta: Record<string, FieldMeta>
  groupName?: string; owner?: string; nextAction?: string; strategy?: string
}
export type GenContact = { firstName: string; lastName: string; role: string; email: string; phone: string } | null
export type GenOffer = { name: string; price: number; perks: OfferPerk[]; visibility: string; stand: string; supports: string; conditions: string; invitations: number; sectorExclusivity: boolean } | null
export type GenContext = { event: EventInfo; partner: GenPartner; contact: GenContact; offer: GenOffer; rights: Record<string, boolean> }

export const RESERVE = 'sous réserve de validation des droits'
export function perkText(p: OfferPerk, rights: Record<string, boolean>) {
  return p.right && !rights[p.right] && !/sous réserve/i.test(p.label) ? `${p.label} (${RESERVE})` : p.label
}

export const VARIABLES: [string, string][] = [
  ['nom_evenement', 'Nom de l’événement'], ['date_evenement', 'Date de l’événement'], ['ville', 'Ville'], ['salle', 'Nom de la salle'],
  ['organisateur', 'Structure organisatrice'], ['nom_responsable', 'Prénom et nom du responsable'], ['fonction_responsable', 'Fonction du responsable'],
  ['email_organisateur', 'Email de l’organisateur'], ['telephone_organisateur', 'Téléphone de l’organisateur'], ['site_organisateur', 'Site internet'],
  ['nom_entreprise', 'Nom de l’entreprise'], ['nom_contact', 'Nom du contact'], ['prenom_contact', 'Prénom du contact'], ['fonction_contact', 'Fonction du contact'],
  ['adresse_entreprise', 'Adresse de l’entreprise'], ['email_contact', 'Email du contact'], ['montant_demande', 'Montant demandé'],
  ['type_partenariat', 'Type de partenariat'], ['contreparties', 'Contreparties'], ['argumentaire_personnalise', 'Argumentaire personnalisé'],
]
/** Informations facultatives : leur absence ne doit pas produire de mention « à compléter » dans les modèles intégrés. */
export function askText(p: Pick<GenPartner, 'amountRequested' | 'inKindRequested'>) {
  const a = p.amountRequested > 0 ? euro(p.amountRequested) : '', k = p.inKindRequested > 0 ? `${euro(p.inKindRequested)} en nature` : ''
  return [a, k].filter(Boolean).join(' et ')
}
export function mergeVars(c: GenContext, extra: { contreparties?: string; argumentaire?: string } = {}): Record<string, string> {
  const { event: e, partner: p, contact: k } = c
  return {
    nom_evenement: e.nom, date_evenement: eventDate(e), ville: e.ville, salle: e.salle, organisateur: e.structure,
    nom_responsable: [e.responsablePrenom, e.responsableNom].filter(Boolean).join(' '), fonction_responsable: e.responsableFonction,
    email_organisateur: e.email, telephone_organisateur: e.telephone, site_organisateur: e.site,
    nom_entreprise: p.name, nom_contact: k?.lastName ?? '', prenom_contact: k?.firstName ?? '', fonction_contact: k?.role ?? '',
    adresse_entreprise: [p.address, [p.postalCode, p.city].filter(Boolean).join(' '), p.country].filter(Boolean).join(', '),
    email_contact: k?.email || p.email, montant_demande: askText(p), type_partenariat: label(PARTNERSHIP_TYPES, p.partnershipType).toLowerCase(),
    contreparties: extra.contreparties ?? p.counterparts, argumentaire_personnalise: extra.argumentaire ?? p.pitch,
  }
}
/** Remplace les variables ; une donnée absente reste visible au lieu d'être inventée. */
export function applyVars(src: string, vars: Record<string, string>) {
  return src.replace(/\{\{\s*([\w]+)\s*\}\}/g, (m, k: string) => {
    if (!(k in vars)) return m
    return vars[k]?.trim() || `[À compléter : ${VARIABLES.find(([v]) => v === k)?.[1] ?? k}]`
  })
}

const HEDGE = /sous réserve|sous condition|réserve de validation|si (les|ces) droits|après validation|à valider|non acquis|ne (sera|serait|peut|constitue|garanti|saurait)|n’est (pas|pas encore)|n'est pas|aucune? |sans validation|à confirmer|ne pas /i
const RIGHT_RX: Record<string, RegExp> = {
  reseaux_machida: /(réseaux sociaux|instagram|facebook|post|story|stories|publication)[^.\n]{0,60}machida|machida[^.\n]{0,60}(réseaux sociaux|instagram|facebook|publiera|post|story)/i,
  rencontre_privee: /(rencontre|dîner|déjeuner|moment|échange|entretien|cocktail|accès)[^.\n]{0,25}(privée?|vip|exclusi)[^.\n]{0,50}(machida|champion|personnalité)|rencontrer[^.\n]{0,30}machida|meet ?(and|&) ?greet/i,
  image_machida: /(image|photo|portrait|nom)[^.\n]{0,30}(de )?(lyoto )?machida[^.\n]{0,60}(commerc|public|campagne|marketing|produit|support)|(exploit|utilis)[^.\n]{0,30}image[^.\n]{0,30}machida/i,
  invitations_gala: /(invitation|place|billet|accès|loge|entrée)s?[^.\n]{0,40}gala/i,
  titre_officiel: /(partenaire|transporteur|hébergeur|équipementier|fournisseur|hôtel|média|sponsor|banque)s? officiel/i,
}
/** Repère les promesses non couvertes par un droit validé et les informations restant à compléter. */
export function checkDocument(text: string, rights: Record<string, boolean>, confirmed: boolean): string[] {
  const out = new Set<string>()
  const units = text.split(/\n+|(?<=[.!?])\s+/)
  for (const u of units) {
    if (HEDGE.test(u)) continue
    for (const [k, name] of RIGHTS) if (!rights[k] && RIGHT_RX[k].test(u)) out.add(`Droit non validé — ${name} : « ${u.trim().slice(0, 140)} »`)
    if (!confirmed && /machida (sera|est) (présent|confirmé)|présence confirmée|venue confirmée/i.test(u)) out.add(`La venue de Lyoto Machida n’est pas confirmée : « ${u.trim().slice(0, 140)} »`)
  }
  const missing = [...new Set([...text.matchAll(/\[À compléter : ([^\]]+)\]/g)].map((m) => m[1]))]
  if (missing.length) out.add(`Informations à compléter : ${missing.join(', ')}`)
  return [...out]
}

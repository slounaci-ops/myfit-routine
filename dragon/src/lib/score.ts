import type { FieldMeta, PartnerCriterion } from './types'
type In = {
  category: string; city: string; postalCode: string; country: string; sportsHistory: string; email: string; phone: string; contactPage: string
  partnershipType: string; inKindRequested: number; name: string; sector: string; meta: Record<string, FieldMeta>; contacts?: number
}
const AFFINITY: Record<string, [number, string]> = {
  sport: [20, 'Marque du sport ou des sports de combat : cible directe de l’événement'], institution: [15, 'Acteur institutionnel ou sportif du territoire'],
  media: [12, 'Média susceptible de couvrir un événement sportif'], restauration: [10, 'Offre utile aux participants et au public'],
  hotellerie: [9, 'Accueil d’une personnalité internationale'], transport: [9, 'Dimension internationale et déplacements'],
  banque: [9, 'Secteur habituellement présent dans le soutien au sport local'], entreprise: [8, 'Employeur ou enseigne du territoire'], pme: [7, 'Ancrage local'],
}
const SAVING: Record<string, [number, string]> = {
  transport: [15, 'Peut prendre en charge les billets d’avion ou les transferts'], hotellerie: [15, 'Peut prendre en charge l’hébergement'],
  restauration: [13, 'Peut prendre en charge les repas ou l’eau'], media: [10, 'Peut réduire le poste communication'], sport: [10, 'Peut fournir le matériel ou les tatamis'],
  pme: [10, 'Peut fournir une prestation (sécurité, nettoyage, impression, image…)'], institution: [9, 'Peut mettre un équipement à disposition'],
}
const POTENTIAL: Record<string, number> = { banque: 12, transport: 11, entreprise: 11, sport: 11, hotellerie: 8, restauration: 7, institution: 9, media: 5, pme: 4 }
/** Principales communes, pour situer une ville saisie sans code postal. */
const NORD = /^(lille|roubaix|tourcoing|villeneuve[ -]d.?ascq|dunkerque|valenciennes|douai|wattrelos|marcq[ -]en[ -]bar(œ|oe)ul|cambrai|maubeuge|lambersart|armenti[eè]res|la madeleine|mons[ -]en[ -]bar(œ|oe)ul|hazebrouck|croix|loos|wasquehal|halluin|seclin|lomme|lesquin|haubourdin|faches[ -]thumesnil|ronchin|bondues|templemars|orchies)\b/i
const HDF = /^(amiens|calais|boulogne[ -]sur[ -]mer|arras|lens|li[eé]vin|b[eé]thune|h[eé]nin[ -]beaumont|saint[ -]omer|beauvais|compi[eè]gne|creil|saint[ -]quentin|laon|soissons|abbeville)\b/i
const known = (m?: FieldMeta) => m?.status === 'verifiee' || m?.status === 'manuel'

/** Score automatique sur 100. Les critères corrigés à la main (basis « manuel ») sont conservés. */
export function computeScore(p: In, previous?: PartnerCriterion[] | null): PartnerCriterion[] {
  const out: PartnerCriterion[] = []
  const add = (key: string, label: string, max: number, value: number, reason: string, basis: 'fait' | 'estimation') => {
    const manual = previous?.find((c) => c.key === key && c.basis === 'manuel')
    out.push(manual ?? { key, label, max, value: Math.max(0, Math.min(max, Math.round(value))), reason, basis })
  }
  const dep = p.postalCode.slice(0, 2)
  const belgian = /belg/i.test(p.country)
  if (p.postalCode || p.city || belgian) {
    const [v, why] = dep === '59' || (!dep && NORD.test(p.city.trim())) ? [20, 'Implantation dans le Nord'] : ['62', '80', '60', '02'].includes(dep) || (!dep && HDF.test(p.city.trim())) ? [15, 'Implantation dans les Hauts-de-France']
      : belgian ? [14, 'Implantation en Belgique'] : !dep ? [8, 'Distance à vérifier : code postal manquant'] : [8, 'Implantation hors de la région']
    add('proximite', 'Proximité géographique', 20, v, `${why}${p.city ? ` (${p.city})` : ''}`, (dep ? known(p.meta.postalCode) : known(p.meta.city) && !why.startsWith('Distance')) || (belgian && known(p.meta.country)) ? 'fait' : 'estimation')
  } else {
    const local = /lille|nord|hauts|région|département|métropole/i.test(p.name) || p.category === 'pme'
    add('proximite', 'Proximité géographique', 20, local ? 16 : 8, local ? 'Le nom suggère une présence locale ; adresse à vérifier' : 'Adresse inconnue : valeur prudente', 'estimation')
  }
  const [a, aw] = AFFINITY[p.category] ?? [7, 'Secteur sans lien direct connu']
  add('affinite', 'Affinité MMA, karaté ou sport', 20, a, aw, 'estimation')
  if (p.sportsHistory.trim()) add('historique', 'Historique de sponsoring', 15, known(p.meta.sportsHistory) ? 14 : 10, known(p.meta.sportsHistory) ? 'Partenariats sportifs renseignés et vérifiés' : 'Partenariats sportifs repérés, à confirmer', known(p.meta.sportsHistory) ? 'fait' : 'estimation')
  else add('historique', 'Historique de sponsoring', 15, 4, 'Aucun historique renseigné à ce stade', 'estimation')
  add('valeurs', 'Cohérence avec les valeurs', 10, p.category === 'sport' || p.category === 'institution' ? 9 : 6, 'Appréciation selon le secteur d’activité', 'estimation')
  const [s, sw] = SAVING[p.category] ?? [4, 'Pas de poste de dépense évident à prendre en charge']
  add('economie', 'Capacité à réduire une dépense', 15, s, sw, 'estimation')
  add('potentiel', 'Potentiel financier estimé', 12, POTENTIAL[p.category] ?? 5, 'Ordre de grandeur selon le secteur, sans donnée financière vérifiée', 'estimation')
  const ways = [p.email && 'email', p.phone && 'téléphone', p.contactPage && 'page de contact', p.contacts && 'interlocuteur identifié'].filter(Boolean)
  const facts = known(p.meta.email) || known(p.meta.phone) || known(p.meta.contactPage) || !!p.contacts
  add('contact', 'Facilité de prise de contact', 8, ways.length * 2 + (ways.length ? 1 : 1), ways.length ? `Disponible : ${ways.join(', ')}` : 'Aucune coordonnée disponible', ways.length && facts ? 'fait' : 'estimation')
  return out
}
export const scoreTotal = (c?: PartnerCriterion[] | null) => (c ?? []).reduce((s, x) => s + x.value, 0)

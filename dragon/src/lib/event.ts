export type EventInfo = {
  nom: string; dateDebut: string; dateFin: string; periode: string; ville: string; region: string; adresseLieu: string; salle: string
  structure: string; statutJuridique: string; siret: string; adresseStructure: string
  responsableNom: string; responsablePrenom: string; responsableFonction: string; telephone: string; email: string; site: string; reseaux: string
  logoStructureId: string; logoEvenementId: string; signatureId: string
  participants: number; spectateurs: number
  presentation: string; presentationMachida: string; programme: string; objectifs: string; zone: string
  formule: 'samedi' | 'weekend'; objectifSponsoring: number
  confirmation: 'projet' | 'negociation' | 'confirme'
}
export const CONFIRMATIONS = [['projet', 'Projet — non confirmé'], ['negociation', 'En cours de contractualisation'], ['confirme', 'Confirmé par contrat']] as const

export const DEFAULT_EVENT: EventInfo = {
  nom: 'THE DRAGON EXPERIENCE 2027', dateDebut: '', dateFin: '', periode: 'avril ou mai 2027', ville: 'Lille', region: 'Hauts-de-France, France',
  adresseLieu: '', salle: '', structure: '', statutJuridique: '', siret: '', adresseStructure: '',
  responsableNom: '', responsablePrenom: '', responsableFonction: '', telephone: '', email: '', site: '', reseaux: '',
  logoStructureId: '', logoEvenementId: '', signatureId: '', participants: 0, spectateurs: 0,
  presentation: `THE DRAGON EXPERIENCE 2027 est un projet d’événement sportif international consacré aux arts martiaux et aux sports de combat, organisé à Lille et dans la métropole lilloise.\n\nIl associe des sessions d’enseignement ouvertes aux pratiquants de karaté et de MMA à un temps fort en soirée, autour d’un gala de MMA organisé de manière indépendante. L’ambition est de réunir, au cœur des Hauts-de-France et à proximité immédiate de la Belgique, une communauté de pratiquants, d’entraîneurs, de clubs et d’entreprises autour de valeurs communes : exigence, respect, transmission.`,
  presentationMachida: `Lyoto Machida est un ancien champion du monde de l’UFC dans la catégorie des poids mi-lourds. Surnommé « The Dragon », ce combattant brésilien est issu du karaté, discipline qu’il a portée au plus haut niveau du MMA.\n\nSon style, fondé sur la distance, le timing et la précision, en fait une figure internationale des sports de combat, reconnue aussi bien par les karatékas que par les pratiquants de MMA.`,
  programme: `### Samedi\n- Matin : 2 heures d’enseignement\n- Après-midi : 2 heures d’enseignement\n- Soir : 2 heures de présence au gala de MMA\n\n### Dimanche (formule week-end)\n- 3 heures de formation technique avancée avec des professionnels`,
  objectifs: `- Proposer un enseignement technique de niveau international accessible aux pratiquants de la région\n- Rassembler les communautés du karaté et du MMA\n- Valoriser la métropole lilloise comme terre de sports de combat\n- Associer les entreprises du territoire à un projet sportif fédérateur`,
  zone: 'Lille et métropole lilloise, Hauts-de-France, Belgique francophone et flamande frontalière',
  formule: 'weekend', objectifSponsoring: 20000, confirmation: 'projet',
}

export type AppSettings = {
  followupDays: number[]; aiMonthlyBudgetUsd: number; cacheDays: number; openingBalance: number; budgetFormula: 'samedi' | 'weekend'; model: string
}
export const DEFAULT_SETTINGS: AppSettings = { followupDays: [7, 14, 21], aiMonthlyBudgetUsd: 30, cacheDays: 30, openingBalance: 0, budgetFormula: 'weekend', model: 'claude-opus-5-6' }
export type RightsState = Record<string, boolean>

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
export function dateFr(iso?: string | null) {
  if (!iso) return ''
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${d === 1 ? '1er' : d} ${MOIS[m - 1]} ${y}`
}
export function eventDate(e: EventInfo) {
  if (!e.dateDebut) return e.periode || 'date à définir'
  if (!e.dateFin || e.dateFin === e.dateDebut) return dateFr(e.dateDebut)
  return `du ${dateFr(e.dateDebut)} au ${dateFr(e.dateFin)}`
}
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date())
export function addDays(iso: string, n: number) {
  const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10)
}
export const euro = (n: number, dec = 0) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: dec, maximumFractionDigits: dec }).format(Object.is(n, -0) ? 0 : n)

export const STATUSES = [
  ['a_rechercher', 'À rechercher'], ['coordonnees', 'Coordonnées identifiées'], ['a_contacter', 'À contacter'],
  ['dossier_prepare', 'Dossier préparé'], ['mail_envoye', 'Mail envoyé'], ['a_relancer', 'À relancer'],
  ['en_discussion', 'En discussion'], ['rdv_prevu', 'Rendez-vous prévu'], ['proposition', 'Proposition transmise'],
  ['negociation', 'En négociation'], ['accord', 'Accord de principe'], ['convention', 'Convention signée'],
  ['confirme', 'Partenaire confirmé'], ['refuse', 'Refusé'], ['sans_reponse', 'Sans réponse'], ['archive', 'Archivé'],
] as const
export const statusLabel = (k: string) => STATUSES.find(([s]) => s === k)?.[1] ?? k
export const statusRank = (k: string) => STATUSES.findIndex(([s]) => s === k)
/** Statuts pour lesquels la sollicitation n'est plus en cours. */
export const CLOSED = ['refuse', 'sans_reponse', 'archive']

export const CATEGORIES = [
  ['sport', 'Marques sportives et sports de combat'], ['transport', 'Transport aérien et mobilité'],
  ['hotellerie', 'Hôtellerie'], ['restauration', 'Restauration et boissons'], ['banque', 'Banques et assurances'],
  ['entreprise', 'Grandes entreprises régionales'], ['media', 'Médias et communication'],
  ['institution', 'Institutions et organismes sportifs'], ['pme', 'PME locales'],
] as const
export const categoryLabel = (k: string) => CATEGORIES.find(([s]) => s === k)?.[1] ?? k

export const PRIORITIES = [['haute', 'Haute'], ['moyenne', 'Moyenne'], ['basse', 'Basse']] as const
export const PARTNERSHIP_TYPES = [
  ['financier', 'Financier'], ['nature', 'En nature'], ['mixte', 'Financier et en nature'], ['media', 'Média'], ['institutionnel', 'Institutionnel'],
] as const
export const FACT_STATUSES = [
  ['verifiee', 'Vérifiée'], ['a_confirmer', 'À confirmer'], ['non_trouvee', 'Non trouvée'], ['manuel', 'Renseignée manuellement'],
] as const
export const TASK_STATUSES = [['a_faire', 'À faire'], ['en_cours', 'En cours'], ['bloquee', 'Bloquée'], ['terminee', 'Terminée']] as const
export const CALENDAR_TYPES = [
  ['rendez_vous', 'Rendez-vous'], ['relance', 'Relance'], ['contrat', 'Échéance contractuelle'], ['paiement', 'Paiement attendu'],
  ['reservation', 'Réservation'], ['tache', 'Tâche'], ['evenement', 'Événement'], ['autre', 'Autre'],
] as const
export const INTERACTION_TYPES = [
  ['note', 'Note'], ['mail', 'Mail'], ['appel', 'Appel'], ['rendez_vous', 'Rendez-vous'], ['courrier', 'Courrier'],
  ['linkedin', 'LinkedIn'], ['statut', 'Changement de statut'], ['document', 'Document'], ['recherche', 'Recherche'],
] as const
export const FOLDERS = [
  ['dossiers', 'Dossiers de sponsoring'], ['mails', 'Mails'], ['courriers', 'Courriers'], ['conventions', 'Conventions'],
  ['devis', 'Devis'], ['factures', 'Factures'], ['logos', 'Logos'], ['visuels', 'Visuels'],
  ['contrats', 'Documents contractuels'], ['bilans', 'Bilans'],
] as const
export const TONES = [
  ['institutionnel', 'Institutionnel'], ['professionnel', 'Professionnel'], ['commercial', 'Commercial'],
  ['chaleureux', 'Chaleureux'], ['direct', 'Direct'], ['premium', 'Premium'],
] as const

export const DOC_TYPES = [
  ['dossier', 'Dossier de sponsoring personnalisé', 'dossiers'],
  ['mail_contact', 'Mail de premier contact', 'mails'],
  ['mail_presentation', 'Mail de présentation de l’événement', 'mails'],
  ['mail_financier', 'Mail de demande de sponsoring financier', 'mails'],
  ['mail_nature', 'Mail de demande de partenariat en nature', 'mails'],
  ['mail_rdv', 'Mail de demande de rendez-vous', 'mails'],
  ['lettre', 'Lettre officielle de sponsoring', 'courriers'],
  ['mail_relance1', 'Mail de première relance', 'mails'],
  ['mail_relance2', 'Mail de deuxième relance', 'mails'],
  ['mail_apres_rdv', 'Mail après rendez-vous', 'mails'],
  ['mail_remerciement', 'Mail de remerciement', 'mails'],
  ['mail_confirmation', 'Mail de confirmation de partenariat', 'mails'],
  ['mail_convention', 'Mail de transmission de convention', 'mails'],
  ['mail_bilan', 'Mail de bilan après l’événement', 'bilans'],
  ['script_tel', 'Argumentaire téléphonique', 'courriers'],
  ['linkedin', 'Message LinkedIn', 'mails'],
  ['convention', 'Convention de partenariat à faire valider', 'conventions'],
  ['fiche', 'Fiche récapitulative du partenaire', 'dossiers'],
] as const
export type DocType = (typeof DOC_TYPES)[number][0]
export const docTypeLabel = (k: string) => DOC_TYPES.find(([s]) => s === k)?.[1] ?? k
export const isMailType = (k: string) => k.startsWith('mail_') || k === 'modele'

/** [clé, libellé, réservé aux partenariats financiers, réservé aux partenariats en nature] */
export const PARTNER_STEPS: [string, string, boolean?, boolean?][] = [
  ['identifiee', 'Entreprise identifiée'], ['coord_recherchees', 'Coordonnées recherchées'], ['coord_verifiees', 'Coordonnées vérifiées'],
  ['interlocuteur', 'Interlocuteur identifié'], ['argumentaire', 'Argumentaire personnalisé préparé'], ['montant', 'Montant demandé défini'],
  ['dossier', 'Dossier de sponsoring généré'], ['mail_redige', 'Mail rédigé'], ['mail_envoye', 'Mail envoyé'],
  ['relance1', 'Première relance effectuée'], ['relance2', 'Deuxième relance effectuée'], ['rdv', 'Rendez-vous réalisé'],
  ['proposition', 'Proposition commerciale transmise'], ['accord', 'Accord obtenu'], ['convention_envoyee', 'Convention envoyée'],
  ['convention_signee', 'Convention signée'], ['logo', 'Logo récupéré'], ['facture', 'Facture émise si nécessaire', true],
  ['paiement', 'Paiement reçu', true], ['nature', 'Prestation en nature confirmée', false, true], ['contreparties', 'Contreparties réalisées'],
  ['remerciements', 'Remerciements envoyés'], ['bilan', 'Bilan transmis'],
]
export const FINANCIAL_STEPS = PARTNER_STEPS.filter((s) => s[2]).map((s) => s[0])
export const NATURE_STEPS = PARTNER_STEPS.filter((s) => s[3]).map((s) => s[0])
/** Une étape s'applique-t-elle au type de partenariat ? */
export function stepApplies(stepKey: string, type: string) {
  if (FINANCIAL_STEPS.includes(stepKey)) return type === 'financier' || type === 'mixte' || type === 'institutionnel'
  if (NATURE_STEPS.includes(stepKey)) return type === 'nature' || type === 'mixte' || type === 'media'
  return true
}

export const EVENT_CATEGORIES = [
  'Contractualisation avec Lyoto Machida', 'Transport aérien', 'Hébergement', 'Restauration', 'Déplacements locaux', 'Recherche de sponsors',
  'Réservation de salle', 'Matériel sportif', 'Sécurité', 'Secours', 'Assurances', 'Communication', 'Billetterie', 'Gala',
  'Gestion administrative', 'Fiscalité', 'Logistique', 'Accueil VIP', 'Gestion des contreparties', 'Bilan post-événement',
]

/** Droits qui exigent une validation avant toute promesse à un sponsor. */
export const RIGHTS = [
  ['reseaux_machida', 'Publication sur les réseaux sociaux de Lyoto Machida'],
  ['rencontre_privee', 'Rencontre privée avec Lyoto Machida'],
  ['image_machida', 'Utilisation commerciale de l’image de Lyoto Machida'],
  ['invitations_gala', 'Invitations au gala de MMA'],
  ['titre_officiel', 'Usage du titre de partenaire « officiel »'],
] as const

export const ROLES = [
  ['admin', 'Administrateur'], ['organisateur', 'Organisateur'], ['sponsoring', 'Chargé de sponsoring'],
  ['collaborateur', 'Collaborateur'], ['lecture', 'Lecture seule'],
] as const
export type Role = (typeof ROLES)[number][0]
const RANK: Record<string, number> = { lecture: 0, collaborateur: 1, sponsoring: 2, organisateur: 3, admin: 4 }
export const hasRole = (role: string, min: Role) => (RANK[role] ?? -1) >= RANK[min]
export const label = (list: readonly (readonly [string, string, ...unknown[]])[], k: string) => list.find((x) => x[0] === k)?.[1] ?? k

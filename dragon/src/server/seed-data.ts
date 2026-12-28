type Seed = [name: string, opts?: { type?: string; group?: string; money?: number; nature?: number; prio?: string; sector?: string; request?: string }]
const PISTE = 'piste'
export const SEED_PARTNERS: Record<string, { entreprises: Seed[]; pistes?: string[] }> = {
  sport: { entreprises: [
    ['Venum', { type: 'mixte', prio: 'haute', sector: 'Équipement de sports de combat' }], ['Decathlon', { group: 'Galaxie Mulliez (à confirmer)', prio: 'haute', type: 'mixte', sector: 'Distribution d’articles de sport' }],
    ['Footkorner', { sector: 'Distribution d’articles de sport' }], ['Intersport', { sector: 'Distribution d’articles de sport' }], ['Metal Boxe', { type: 'mixte', sector: 'Équipement de sports de combat' }],
    ['RDX Sports', { type: 'mixte', sector: 'Équipement de sports de combat' }], ['Adidas Combat Sports', { type: 'mixte', sector: 'Équipement de sports de combat' }], ['Hayabusa', { type: 'mixte', sector: 'Équipement de sports de combat' }],
    ['Basic-Fit', { sector: 'Salles de sport' }], ['Fitness Park', { sector: 'Salles de sport' }], ['Nutrimuscle', { type: 'mixte', sector: 'Nutrition sportive' }], ['Red Bull', { sector: 'Boissons énergisantes' }]] },
  transport: { entreprises: [
    ['Air France', { type: 'nature', group: 'Groupe Air France-KLM', prio: 'haute', nature: 8000, sector: 'Transport aérien' }], ['Air France-KLM', { type: 'nature', group: 'Groupe Air France-KLM', sector: 'Transport aérien' }],
    ['LATAM Airlines', { type: 'nature', prio: 'haute', nature: 8000, sector: 'Transport aérien' }], ['SNCF', { type: 'nature', nature: 500, sector: 'Transport ferroviaire' }], ['GGP Auto', { type: 'nature', sector: 'Automobile' }],
    ['Sixt', { type: 'nature', sector: 'Location de véhicules' }], ['Europcar', { type: 'nature', sector: 'Location de véhicules' }], ['Avis', { type: 'nature', sector: 'Location de véhicules' }]] },
  hotellerie: { entreprises: [
    ['Hôtel Barrière Lille', { type: 'nature', group: 'Groupe Barrière', prio: 'haute', nature: 1760, sector: 'Hôtellerie' }], ['L’Hermitage Gantois', { type: 'nature', nature: 1760, sector: 'Hôtellerie' }], ['Hôtel Carlton Lille', { type: 'nature', nature: 1760, sector: 'Hôtellerie' }],
    ['Groupe Accor', { type: 'nature', group: 'Accor', sector: 'Hôtellerie' }], ['Novotel Lille', { type: 'nature', group: 'Accor', nature: 1760, sector: 'Hôtellerie' }], ['Hilton Lille', { type: 'nature', nature: 1760, sector: 'Hôtellerie' }]] },
  restauration: { entreprises: [['Dupont Restauration', { type: 'nature', nature: 800, sector: 'Restauration collective' }], ['Cristaline', { type: 'nature', nature: 350, sector: 'Eau embouteillée', request: 'la fourniture d’eau en bouteille pour les participants, les intervenants et l’équipe' }]],
    pistes: ['McDonald’s — franchisés locaux', 'Restaurants indépendants de la métropole lilloise'] },
  banque: { entreprises: [['Cofidis', { group: 'Groupe Crédit Mutuel (à confirmer)', sector: 'Crédit à la consommation' }], ['Crédit Mutuel Nord Europe', { group: 'Groupe Crédit Mutuel (à confirmer)', prio: 'haute', sector: 'Banque' }], ['Crédit Agricole Nord de France', { sector: 'Banque' }],
    ['Caisse d’Épargne Hauts de France', { group: 'Groupe BPCE', sector: 'Banque' }], ['Banque Populaire du Nord', { group: 'Groupe BPCE', sector: 'Banque' }], ['Groupama Nord-Est', { sector: 'Assurance' }], ['MAIF', { sector: 'Assurance' }]], pistes: ['AXA — agences locales'] },
  entreprise: { entreprises: [['Boulanger', { group: 'Galaxie Mulliez (à confirmer)', sector: 'Distribution' }], ['Norauto', { group: 'Galaxie Mulliez (à confirmer)', sector: 'Services automobiles' }], ['Electro Dépôt', { group: 'Galaxie Mulliez (à confirmer)', sector: 'Distribution' }],
    ['Auchan', { group: 'Galaxie Mulliez (à confirmer)', sector: 'Grande distribution' }], ['Leroy Merlin', { group: 'Galaxie Mulliez (à confirmer)', sector: 'Distribution bricolage' }], ['Groupe Partouche', { sector: 'Casinos et loisirs' }], ['Groupe Barrière', { group: 'Groupe Barrière', sector: 'Hôtellerie et casinos' }],
    ['Actual Group', { sector: 'Travail temporaire' }], ['Adecco', { sector: 'Travail temporaire' }], ['Proman', { sector: 'Travail temporaire' }], ['Alive Groupe'], ['Ramery', { sector: 'Bâtiment et travaux publics' }], ['Groupe Baudelet', { sector: 'Environnement' }]] },
  media: { entreprises: [['La Voix du Nord', { type: 'media', sector: 'Presse' }], ['BFM Grand Lille', { type: 'media', sector: 'Télévision' }], ['ici Nord', { type: 'media', sector: 'Radio' }], ['France 3 Hauts-de-France', { type: 'media', sector: 'Télévision' }]], pistes: ['Médias spécialisés dans le MMA et le karaté'] },
  institution: { entreprises: [['Métropole européenne de Lille', { sector: 'Collectivité' }], ['Région Hauts-de-France', { sector: 'Collectivité' }], ['Département du Nord', { sector: 'Collectivité' }], ['Mairie de Lille', { sector: 'Collectivité' }],
    ['Fédération française de karaté', { sector: 'Fédération sportive' }], ['Ligue régionale de karaté', { sector: 'Fédération sportive' }], ['FMMAF', { sector: 'Fédération sportive' }]], pistes: ['Mairie de la commune organisatrice'] },
  pme: { entreprises: [], pistes: ['Entreprises de sécurité privée', 'Entreprises de BTP', 'Agences immobilières', 'Concessions automobiles', 'Salles de sport indépendantes', 'Restaurants', 'Entreprises de logistique', 'Agences d’intérim', 'Entreprises de nettoyage', 'Imprimeurs', 'Photographes', 'Vidéastes'] },
}
export function seedPartnerRows() {
  let position = 0
  return Object.entries(SEED_PARTNERS).flatMap(([category, g]) => [
    ...g.entreprises.map(([name, o = {}]) => ({ name, category, kind: 'entreprise', sector: o.sector ?? '', groupName: o.group ?? '', partnershipType: o.type ?? (category === 'institution' ? 'institutionnel' : 'financier'), amountRequested: o.money ?? 0, inKindRequested: o.nature ?? 0, request: o.request ?? '', priority: o.prio ?? 'moyenne', position: position++ })),
    ...(g.pistes ?? []).map((name) => ({ name, category, kind: PISTE, sector: '', groupName: '', partnershipType: category === 'media' ? 'media' : 'nature', amountRequested: 0, inKindRequested: 0, request: '', priority: 'basse', position: position++ })),
  ])
}

export const SEED_BUDGET: [string, string, number, number, boolean?][] = [
  ['cachet', 'Cachet', 13500, 18000], ['avion', 'Billets d’avion', 8000, 8000], ['hotel', 'Hôtel', 1320, 1760], ['restauration', 'Restauration', 600, 800],
  ['transferts', 'Transferts Paris-Lille', 500, 500], ['deplacements', 'Déplacements locaux', 350, 450], ['banque', 'Frais bancaires', 250, 350], ['imprevus', 'Imprévus', 2452, 2986],
  ['salle', 'Location salle', 1200, 2000], ['tatamis', 'Tatamis', 800, 1000], ['communication', 'Communication', 1500, 1500], ['photo', 'Photo et vidéo', 800, 1200],
  ['sono', 'Sonorisation', 400, 500], ['securite', 'Sécurité', 600, 800], ['secours', 'Secours', 400, 600], ['assurance', 'Assurance', 350, 450], ['personnel', 'Personnel', 500, 700],
  ['interprete', 'Interprète', 400, 600], ['eau', 'Eau', 250, 350], ['nettoyage', 'Nettoyage', 250, 350],
  ['retenue', 'Retenue à la source sur le cachet', 0, 0, true], ['tva', 'TVA non récupérable', 0, 0, true], ['sociales', 'Charges sociales et déclarations', 0, 0, true],
  ['visa', 'Visa et autorisations de travail', 0, 0, true], ['admin', 'Frais administratifs et juridiques', 0, 0, true], ['sacem', 'Droits de diffusion musicale', 0, 0, true],
]

const P = (label: string, right?: string) => ({ label, ...(right ? { right } : {}) })
export const SEED_OFFERS = [
  { name: 'Partenaire titre', kind: 'financier', price: 7500, maxPartners: 1, sectorExclusivity: true, invitations: 10, visibility: 'Présence prioritaire sur tous les supports', stand: 'Stand de 9 m² en emplacement principal', supports: 'Affiche, programme, site, signalétique, fonds photo', conditions: 'Convention signée et versement avant impression des supports', perks: [P('Association du nom du partenaire à celui de l’événement'), P('Logo en première position sur l’ensemble des supports'), P('Prise de parole à l’ouverture'), P('Invitations au gala de MMA', 'invitations_gala')] },
  { name: 'Partenaire Gold', kind: 'financier', price: 3000, maxPartners: 4, sectorExclusivity: true, invitations: 6, visibility: 'Logo grand format sur les supports principaux', stand: 'Stand de 6 m²', supports: 'Affiche, programme, site, fonds photo', conditions: 'Convention signée', perks: [P('Logo sur l’affiche et le programme'), P('Mentions au micro pendant l’événement'), P('Stand de présentation')] },
  { name: 'Partenaire Silver', kind: 'financier', price: 1500, maxPartners: 8, sectorExclusivity: false, invitations: 4, visibility: 'Logo sur le programme et le site', stand: 'Table de présentation', supports: 'Programme, site', conditions: 'Convention signée', perks: [P('Logo sur le programme et le site'), P('Table de présentation sur place')] },
  { name: 'Partenaire Bronze', kind: 'financier', price: 500, maxPartners: 20, sectorExclusivity: false, invitations: 2, visibility: 'Logo sur la page des partenaires', stand: '', supports: 'Site', conditions: '', perks: [P('Logo sur la page des partenaires'), P('Remerciements en fin d’événement')] },
  { name: 'Partenaire en nature', kind: 'nature', price: 0, maxPartners: 0, sectorExclusivity: false, invitations: 0, visibility: 'Équivalente à l’offre financière de même valeur', stand: 'Selon la prestation', supports: 'Selon la prestation', conditions: 'Valeur égale à l’économie réelle générée', perks: [P('Mention de la prestation fournie'), P('Valorisation en tant que fournisseur officiel', 'titre_officiel')] },
  { name: 'Partenaire institutionnel', kind: 'institutionnel', price: 0, maxPartners: 0, sectorExclusivity: false, invitations: 4, visibility: 'Logo institutionnel sur les supports', stand: '', supports: 'Affiche, programme, site', conditions: 'Selon le règlement de la collectivité ou de la fédération', perks: [P('Présence du logo institutionnel'), P('Prise de parole à l’ouverture')] },
  { name: 'Partenaire média', kind: 'media', price: 0, maxPartners: 4, sectorExclusivity: false, invitations: 4, visibility: 'Logo sur les supports', stand: '', supports: 'Affiche, programme, site', conditions: 'Échange de visibilité défini par convention', perks: [P('Accès presse organisé'), P('Interlocuteur dédié pour les contenus')] },
  { name: 'Partenaire sur mesure', kind: 'mesure', price: 0, maxPartners: 0, sectorExclusivity: false, invitations: 0, visibility: 'À définir', stand: 'À définir', supports: 'À définir', conditions: 'À définir ensemble', perks: [P('Contreparties construites selon les objectifs du partenaire')] },
]

export const SEED_EVENT_TASKS: [string, string, string?][] = [
  ['Contractualisation avec Lyoto Machida', 'Choisir la formule (samedi ou week-end)', 'haute'], ['Contractualisation avec Lyoto Machida', 'Obtenir et faire relire le contrat', 'haute'], ['Contractualisation avec Lyoto Machida', 'Faire préciser les droits d’image, réseaux sociaux et rencontres', 'haute'],
  ['Transport aérien', 'Demander un devis pour deux billets affaires Rio de Janeiro – Paris', 'haute'], ['Hébergement', 'Réserver un hôtel 4 ou 5 étoiles'], ['Restauration', 'Organiser les repas de l’invité et de son accompagnant'],
  ['Déplacements locaux', 'Organiser les transferts Paris – Lille et les trajets locaux'], ['Recherche de sponsors', 'Valider la liste des prospects prioritaires', 'haute'], ['Réservation de salle', 'Comparer et réserver la salle', 'haute'],
  ['Matériel sportif', 'Prévoir les tatamis et le matériel pédagogique'], ['Sécurité', 'Définir le dispositif de sécurité'], ['Secours', 'Contacter une association de secourisme'], ['Assurances', 'Vérifier la responsabilité civile et l’assurance annulation', 'haute'],
  ['Communication', 'Préparer l’identité visuelle et le plan de communication'], ['Billetterie', 'Définir les tarifs et ouvrir la billetterie'], ['Gala', 'Formaliser l’articulation avec l’organisateur du gala', 'haute'],
  ['Gestion administrative', 'Effectuer les déclarations et demandes d’autorisation'], ['Fiscalité', 'Vérifier la fiscalité du cachet et la retenue à la source', 'haute'], ['Logistique', 'Établir le planning d’installation et de démontage'],
  ['Accueil VIP', 'Préparer l’accueil de l’invité et l’interprète'], ['Gestion des contreparties', 'Suivre la réalisation des contreparties promises'], ['Bilan post-événement', 'Rédiger et transmettre le bilan aux partenaires'],
]

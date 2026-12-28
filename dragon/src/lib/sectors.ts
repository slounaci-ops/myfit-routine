import type { GenPartner } from './merge'
/** Argumentaires par secteur, utilisés sans IA et comme base factuelle pour l'IA. */
export type Angle = { interest: string; reasons: string[]; request: string; perks: { label: string; right?: string }[]; comms: string[]; title: string }

const A: Record<string, Angle> = {
  sport: {
    title: 'Équiper et rencontrer les pratiquants',
    interest: 'toucher directement des pratiquants de MMA et de karaté, des entraîneurs et des clubs, au moment même où ils s’entraînent',
    reasons: ['Un public directement concerné par vos produits : pratiquants, entraîneurs et responsables de clubs', 'La possibilité de présenter, faire essayer et vendre vos équipements sur place', 'Un contexte technique crédible, centré sur l’enseignement et non sur le seul spectacle'],
    request: 'un soutien financier, complété si possible par une dotation en équipement (tenues, protections, matériel pédagogique)',
    perks: [{ label: 'Stand commercial et espace d’essai pendant les sessions' }, { label: 'Présence de la marque sur les supports sportifs (tatamis, fonds photo)' }, { label: 'Logo sur les tenues de l’équipe d’organisation' }, { label: 'Association de la marque à l’image de l’intervenant', right: 'image_machida' }],
    comms: ['Présentation de vos équipements dans les informations adressées aux clubs inscrits', 'Jeu-concours avec dotation de la marque auprès des participants'],
  },
  aerien: {
    title: 'Relier Rio de Janeiro et la métropole lilloise',
    interest: 'associer votre compagnie à un projet qui repose, très concrètement, sur une liaison entre le Brésil et la France',
    reasons: ['Un récit naturel : le voyage est la première étape de l’événement', 'Une dimension internationale, entre le Brésil, la France et la Belgique', 'Une communauté de sportifs, de clubs et d’accompagnants amenés à se déplacer'],
    request: 'la prise en charge totale ou partielle de deux billets aller-retour en classe affaires au départ de Rio de Janeiro',
    perks: [{ label: 'Valorisation en tant que transporteur officiel de l’événement', right: 'titre_officiel' }, { label: 'Présence du logo sur l’ensemble des supports de communication' }, { label: 'Contenu éditorial consacré au voyage entre Rio et la France, sous réserve d’accord des personnes concernées' }],
    comms: ['Article « Coulisses » consacré à l’organisation du voyage', 'Mention du transporteur dans le dossier de presse'],
  },
  mobilite: {
    title: 'Assurer les déplacements de l’événement',
    interest: 'démontrer la qualité de votre service de mobilité au cœur d’un événement recevant une personnalité internationale',
    reasons: ['Une démonstration concrète : transferts, accueil et déplacements locaux', 'Une visibilité auprès d’un public mobile venant de toute la région et de Belgique', 'Un partenariat simple à mettre en place et facile à valoriser'],
    request: 'la mise à disposition de véhicules ou la prise en charge des transferts entre Paris et Lille et des déplacements locaux',
    perks: [{ label: 'Véhicule de l’événement identifié à vos couleurs' }, { label: 'Exposition d’un véhicule ou point d’information sur le site' }, { label: 'Valorisation en tant que partenaire mobilité officiel', right: 'titre_officiel' }],
    comms: ['Informations pratiques « Venir à l’événement » présentées avec votre marque', 'Photographies des véhicules lors de l’accueil des intervenants'],
  },
  hotellerie: {
    title: 'Accueillir une personnalité internationale',
    interest: 'mettre en valeur votre savoir-faire d’accueil à l’occasion de la venue envisagée d’une personnalité internationale du sport',
    reasons: ['Une illustration directe de la qualité de votre accueil', 'Une visibilité auprès des participants, intervenants et invités à la recherche d’un hébergement', 'Une contribution au rayonnement touristique de la métropole lilloise'],
    request: 'la mise à disposition de deux chambres pendant la durée du séjour',
    perks: [{ label: 'Valorisation en tant qu’hébergeur officiel de l’événement', right: 'titre_officiel' }, { label: 'Recommandation de l’établissement dans les informations pratiques envoyées aux participants' }, { label: 'Communication autour de l’accueil de l’intervenant dans votre établissement, sous réserve de son accord et de validation des droits' }],
    comms: ['Page « Séjourner à Lille » présentant votre établissement', 'Offre d’hébergement relayée auprès des participants extérieurs à la région'],
  },
  restauration: {
    title: 'Nourrir l’effort et la convivialité',
    interest: 'faire découvrir vos produits à des sportifs et à leurs accompagnants dans un moment de convivialité',
    reasons: ['Une consommation sur place, donc une découverte immédiate de vos produits', 'Un lien naturel entre alimentation, hydratation et pratique sportive', 'Une présence locale appréciée des clubs et des familles'],
    request: 'la fourniture de repas, de boissons ou d’eau pour l’équipe, les intervenants et les participants',
    perks: [{ label: 'Point de dégustation ou de vente sur le site' }, { label: 'Logo sur l’espace de restauration et sur les supports du programme' }, { label: 'Distribution d’offres aux participants' }],
    comms: ['Présentation du partenaire restauration dans le guide du participant', 'Mise en avant de l’espace convivialité le jour de l’événement'],
  },
  banque: {
    title: 'Soutenir le sport, accompagner le territoire',
    interest: 'affirmer votre engagement de proximité auprès des associations, des clubs et des dirigeants du territoire',
    reasons: ['Un ancrage régional, au contact des clubs, des familles et des entreprises locales', 'Un soutien lisible à la pratique sportive et à la transmission', 'Un cadre propice aux relations professionnelles avec vos clients et prospects'],
    request: 'un partenariat financier de soutien à l’événement',
    perks: [{ label: 'Logo sur l’ensemble des supports de communication' }, { label: 'Prise de parole ou remise de prix au nom de votre établissement' }, { label: 'Espace de rencontre avec les clubs et dirigeants présents' }, { label: 'Invitations professionnelles aux sessions du samedi' }],
    comms: ['Communiqué commun sur le soutien au sport régional', 'Mise en avant de votre engagement auprès des clubs participants'],
  },
  entreprise: {
    title: 'Fédérer vos équipes et votre territoire',
    interest: 'renforcer votre notoriété et votre marque employeur auprès d’un public régional actif et engagé',
    reasons: ['Un événement implanté dans votre bassin d’activité et d’emploi', 'Un support original de cohésion pour vos collaborateurs', 'Des valeurs partagées : exigence, respect et dépassement de soi'],
    request: 'un partenariat financier ou la mise à disposition de compétences et de matériel',
    perks: [{ label: 'Logo sur les supports de communication et la signalétique' }, { label: 'Places réservées à vos collaborateurs pour les sessions d’enseignement' }, { label: 'Espace de présentation de vos métiers et de vos offres' }],
    comms: ['Portrait de votre entreprise parmi les acteurs engagés du territoire', 'Relais de vos opportunités de recrutement auprès des participants'],
  },
  media: {
    title: 'Raconter un rendez-vous sportif de la région',
    interest: 'proposer à votre audience un sujet régional doté d’une dimension internationale',
    reasons: ['Une histoire à fort potentiel éditorial, entre transmission et haut niveau', 'Des contenus variés : portraits, clubs locaux, coulisses, technique', 'Un public régional et transfrontalier passionné'],
    request: 'un partenariat média : annonce de l’événement, couverture éditoriale et espaces de visibilité',
    perks: [{ label: 'Valorisation en tant que partenaire média officiel', right: 'titre_officiel' }, { label: 'Accès presse organisé et interlocuteur dédié' }, { label: 'Logo sur les supports de l’événement' }],
    comms: ['Jeu-concours à destination de votre audience', 'Calendrier de sujets proposé avant, pendant et après l’événement'],
  },
  institution: {
    title: 'Faire rayonner le territoire par le sport',
    interest: 'contribuer à l’attractivité du territoire et au développement de la pratique sportive',
    reasons: ['Un événement ouvert aux clubs, aux entraîneurs et aux jeunes pratiquants', 'Un rayonnement régional, national et transfrontalier', 'Une démarche de transmission portée par le karaté et les sports de combat'],
    request: 'un soutien institutionnel : subvention, mise à disposition d’un équipement ou accompagnement logistique',
    perks: [{ label: 'Présence du logo institutionnel sur les supports' }, { label: 'Prise de parole lors de l’ouverture' }, { label: 'Actions à destination des clubs et des jeunes du territoire, à définir ensemble' }],
    comms: ['Information auprès des clubs et associations du territoire', 'Bilan de fréquentation et de retombées transmis après l’événement'],
  },
  pme: {
    title: 'Un partenaire local au cœur de l’organisation',
    interest: 'faire connaître votre savoir-faire local auprès d’un public nombreux et d’autres entreprises de la métropole',
    reasons: ['Une démonstration concrète de votre prestation', 'Des rencontres avec les entreprises et clubs partenaires', 'Un engagement à votre mesure, en numéraire ou en nature'],
    request: 'une prestation en nature liée à votre métier ou une contribution financière adaptée à votre entreprise',
    perks: [{ label: 'Logo sur la page des partenaires et sur le site de l’événement' }, { label: 'Mention dans les remerciements' }, { label: 'Mise en relation avec les autres partenaires' }],
    comms: ['Présentation des partenaires locaux sur les supports numériques', 'Photographies de votre prestation pendant l’événement'],
  },
}
export function angleFor(p: Pick<GenPartner, 'category' | 'name' | 'sector'>): Angle {
  if (p.category === 'transport') return /air|latam|airline|aérien|aerien|klm/i.test(`${p.name} ${p.sector}`) ? A.aerien : A.mobilite
  return A[p.category] ?? A.entreprise
}

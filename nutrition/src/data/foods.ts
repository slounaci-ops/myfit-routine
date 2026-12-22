import type { Food, FoodCategory, Portion } from './types'

/**
 * Base d'aliments courants. Valeurs nutritionnelles MOYENNES pour 100 g (ou 100 ml),
 * arrondies, du même ordre que les tables de composition publiques (Ciqual, USDA).
 * Elles sont indicatives : pour un produit précis, scannez son code-barres.
 *
 * Aucun aliment non halal (porc et dérivés, alcool) ne figure dans cette base.
 */

type Extra = Omit<Partial<Food>, 'id' | 'name' | 'category' | 'per100'> & { portion?: Portion | Portion[] }

const FOODS_RAW: [string, string, FoodCategory, [number, number, number, number, number], Extra?][] = [
  // ——— Viandes (à acheter certifiées halal)
  ['poulet_blanc', 'Blanc de poulet (cru)', 'viandes', [110, 23, 0, 1.8, 0], { meat: true, portion: { label: '1 filet', g: 130 } }],
  ['poulet_blanc_cuit', 'Blanc de poulet (cuit)', 'viandes', [150, 31, 0, 3, 0], { meat: true, portion: { label: '1 filet', g: 100 } }],
  ['cuisse_poulet_cuite', 'Cuisse de poulet sans peau (cuite)', 'viandes', [190, 26, 0, 9.5, 0], { meat: true, portion: { label: '1 cuisse', g: 120 } }],
  ['dinde', 'Escalope de dinde (crue)', 'viandes', [107, 24, 0, 1.2, 0], { meat: true, portion: { label: '1 escalope', g: 120 } }],
  ['boeuf_hache_5', 'Bœuf haché 5 % MG (cru)', 'viandes', [125, 21, 0, 5, 0], { meat: true, portion: { label: '1 steak', g: 100 } }],
  ['boeuf_hache_15', 'Bœuf haché 15 % MG (cru)', 'viandes', [215, 18.5, 0, 15, 0], { meat: true, portion: { label: '1 steak', g: 100 } }],
  ['steak_boeuf', 'Steak de bœuf / rumsteck (cru)', 'viandes', [125, 22, 0, 4, 0], { meat: true, portion: { label: '1 steak', g: 130 } }],
  ['veau', 'Escalope de veau (crue)', 'viandes', [105, 22, 0, 2, 0], { meat: true, portion: { label: '1 escalope', g: 120 } }],
  ['agneau', 'Agneau, gigot (cru)', 'viandes', [160, 20, 0, 9, 0], { meat: true, portion: { label: '1 tranche', g: 120 } }],
  ['merguez', 'Merguez halal', 'viandes', [300, 15, 1, 26, 0], { meat: true, portion: { label: '1 merguez', g: 50 }, contains: ['harissa', 'epices'], check: 'Merguez : vérifiez les épices (certaines contiennent de la coriandre).' }],
  ['jambon_dinde', 'Jambon de dinde', 'viandes', [105, 20, 1, 2.5, 0], { meat: true, portion: { label: '1 tranche', g: 30 } }],
  ['blanc_poulet_tranches', 'Blanc de poulet en tranches', 'viandes', [105, 21, 1, 2, 0], { meat: true, portion: { label: '1 tranche', g: 30 } }],
  ['foie_volaille', 'Foie de volaille (cru)', 'viandes', [120, 18, 1, 5, 0], { meat: true }],
  ['viande_kebab', 'Viande de kebab (poulet, cuite)', 'viandes', [210, 22, 3, 12, 0], { meat: true, contains: ['epices'], check: 'Mélange d’épices non précisé : demandez au restaurant (coriandre possible).' }],

  // ——— Poissons
  ['saumon', 'Saumon (cru)', 'poissons', [200, 20, 0, 13, 0], { portion: { label: '1 pavé', g: 125 } }],
  ['cabillaud', 'Cabillaud (cru)', 'poissons', [80, 18, 0, 0.7, 0], { portion: { label: '1 dos', g: 150 } }],
  ['colin', 'Colin / merlu (cru)', 'poissons', [85, 18, 0, 1, 0], { portion: { label: '1 filet', g: 140 } }],
  ['thon_naturel', 'Thon au naturel (égoutté)', 'poissons', [115, 26, 0, 1, 0], { portion: { label: '1 petite boîte', g: 100 } }],
  ['thon_frais', 'Thon frais (cru)', 'poissons', [130, 24, 0, 4, 0], { portion: { label: '1 pavé', g: 130 } }],
  ['sardines_huile', 'Sardines à l’huile (égouttées)', 'poissons', [210, 24, 0, 13, 0], { portion: { label: '1 boîte', g: 90 } }],
  ['maquereau', 'Maquereau (cru)', 'poissons', [205, 19, 0, 14, 0] ],
  ['truite', 'Truite (crue)', 'poissons', [140, 20, 0, 6.5, 0], { portion: { label: '1 filet', g: 120 } }],
  ['crevettes', 'Crevettes décortiquées (cuites)', 'poissons', [95, 21, 0, 1.3, 0], { portion: { label: '1 barquette', g: 150 } }],

  // ——— Œufs
  ['oeuf', 'Œuf entier', 'oeufs', [140, 12.5, 0.7, 9.8, 0], { portion: [{ label: '1 œuf', g: 50 }, { label: '2 œufs', g: 100 }] }],
  ['blanc_oeuf', 'Blanc d’œuf', 'oeufs', [48, 10.5, 0.7, 0.2, 0], { portion: { label: '1 blanc', g: 33 } }],

  // ——— Produits laitiers
  ['lait_demi', 'Lait demi-écrémé', 'laitiers', [46, 3.3, 4.8, 1.6, 0], { dairy: true, liquid: true, portion: { label: '1 verre', g: 200 } }],
  ['lait_ecreme', 'Lait écrémé', 'laitiers', [34, 3.4, 5, 0.1, 0], { dairy: true, liquid: true, portion: { label: '1 verre', g: 200 } }],
  ['lben', 'Lben / lait fermenté', 'laitiers', [40, 3, 4, 1.5, 0], { dairy: true, liquid: true, portion: { label: '1 verre', g: 200 } }],
  ['yaourt_nature', 'Yaourt nature', 'laitiers', [60, 4, 5, 3, 0], { dairy: true, portion: { label: '1 pot', g: 125 } }],
  ['yaourt_grec', 'Yaourt à la grecque', 'laitiers', [120, 5, 4, 10, 0], { dairy: true, portion: { label: '1 pot', g: 150 } }],
  ['skyr', 'Skyr nature', 'laitiers', [63, 11, 4, 0.2, 0], { dairy: true, portion: { label: '1 pot', g: 150 } }],
  ['fromage_blanc_0', 'Fromage blanc 0 %', 'laitiers', [46, 7.5, 4, 0.1, 0], { dairy: true, portion: { label: '1 bol', g: 200 } }],
  ['fromage_blanc_3', 'Fromage blanc 3 %', 'laitiers', [75, 7, 4, 3.4, 0], { dairy: true, portion: { label: '1 bol', g: 200 } }],
  ['cottage', 'Cottage cheese', 'laitiers', [100, 11, 3.5, 4.5, 0], { dairy: true, portion: { label: '1 pot', g: 200 } }],
  ['emmental', 'Emmental râpé', 'laitiers', [380, 28, 0, 29, 0], { dairy: true, portion: { label: '1 poignée', g: 20 }, check: 'Fromage : vérifiez la présure (microbienne, végétale ou halal).' }],
  ['mozzarella', 'Mozzarella', 'laitiers', [250, 18, 1, 19, 0], { dairy: true, portion: { label: '1/2 boule', g: 60 }, check: 'Fromage : vérifiez la présure (microbienne, végétale ou halal).' }],
  ['feta', 'Feta', 'laitiers', [265, 14, 4, 21, 0], { dairy: true, portion: { label: '1 portion', g: 30 }, check: 'Fromage : vérifiez la présure (microbienne, végétale ou halal).' }],
  ['parmesan', 'Parmesan', 'laitiers', [390, 33, 0, 28, 0], { dairy: true, portion: { label: '1 cuillère', g: 10 }, check: 'Le parmesan traditionnel est fait avec de la présure animale : préférez une version certifiée halal.' }],
  ['fromage_fondu', 'Fromage fondu en portion', 'laitiers', [240, 10, 6, 19, 0], { dairy: true, portion: { label: '1 portion', g: 17 } }],
  ['beurre', 'Beurre', 'laitiers', [745, 0.7, 0.6, 82, 0], { dairy: true, portion: { label: '1 noisette', g: 5 } }],
  ['creme_legere', 'Crème fraîche légère 15 %', 'laitiers', [160, 2.8, 4, 15, 0], { dairy: true, portion: { label: '1 c. à soupe', g: 15 } }],
  ['creme_epaisse', 'Crème fraîche 30 %', 'laitiers', [290, 2.4, 3, 30, 0], { dairy: true, portion: { label: '1 c. à soupe', g: 15 } }],

  // ——— Alternatives végétales
  ['boisson_amande', 'Boisson amande sans sucre', 'alternatives', [15, 0.5, 0.3, 1.1, 0.3], { liquid: true, portion: { label: '1 verre', g: 200 } }],
  ['boisson_soja', 'Boisson soja nature', 'alternatives', [40, 3.5, 1.5, 2, 0.5], { liquid: true, portion: { label: '1 verre', g: 200 } }],
  ['boisson_avoine', 'Boisson avoine', 'alternatives', [45, 0.8, 7, 1.5, 0.8], { liquid: true, portion: { label: '1 verre', g: 200 } }],
  ['yaourt_soja', 'Yaourt au soja nature', 'alternatives', [50, 4, 2.5, 2.3, 0.6], { portion: { label: '1 pot', g: 100 } }],
  ['tofu', 'Tofu ferme', 'alternatives', [145, 15, 2, 8.5, 1], { portion: { label: '1 portion', g: 100 } }],
  ['lait_coco', 'Lait de coco', 'alternatives', [190, 2, 3, 19, 0], { liquid: true, portion: { label: '1 c. à soupe', g: 15 } }],

  // ——— Féculents & céréales
  ['riz_blanc_cuit', 'Riz blanc (cuit)', 'feculents', [130, 2.7, 28, 0.3, 0.4], { portion: { label: '1 assiette', g: 180 } }],
  ['riz_complet_cuit', 'Riz complet (cuit)', 'feculents', [120, 2.6, 25, 1, 1.6], { portion: { label: '1 assiette', g: 180 } }],
  ['riz_basmati_cru', 'Riz basmati (cru)', 'feculents', [355, 8, 78, 0.6, 1], { portion: { label: '1 portion', g: 70 } }],
  ['pates_cuites', 'Pâtes (cuites)', 'feculents', [150, 5.5, 30, 0.9, 1.8], { portion: { label: '1 assiette', g: 200 } }],
  ['pates_completes_cuites', 'Pâtes complètes (cuites)', 'feculents', [140, 5.5, 26, 1.1, 4], { portion: { label: '1 assiette', g: 200 } }],
  ['pates_crues', 'Pâtes (crues)', 'feculents', [355, 12, 71, 1.5, 3], { portion: { label: '1 portion', g: 80 } }],
  ['semoule_cuite', 'Semoule de couscous (cuite)', 'feculents', [112, 3.8, 23, 0.2, 1.4], { portion: { label: '1 assiette', g: 180 } }],
  ['boulgour_cuit', 'Boulgour (cuit)', 'feculents', [85, 3, 18.5, 0.2, 4.5], { portion: { label: '1 assiette', g: 180 } }],
  ['quinoa_cuit', 'Quinoa (cuit)', 'feculents', [120, 4.4, 21, 1.9, 2.8], { portion: { label: '1 assiette', g: 150 } }],
  ['ble_cuit', 'Blé précuit (cuit)', 'feculents', [140, 5, 28, 1, 3], { portion: { label: '1 assiette', g: 180 } }],
  ['pomme_de_terre', 'Pomme de terre (cuite à l’eau)', 'feculents', [80, 2, 17, 0.1, 1.8], { portion: { label: '1 moyenne', g: 150 } }],
  ['patate_douce', 'Patate douce (cuite)', 'feculents', [86, 1.6, 20, 0.1, 3], { portion: { label: '1 moyenne', g: 150 } }],
  ['frites_four', 'Frites au four', 'feculents', [170, 3, 27, 5, 2.5], { portion: { label: '1 portion', g: 150 } }],
  ['flocons_avoine', 'Flocons d’avoine', 'feculents', [370, 13, 59, 7, 10], { portion: { label: '4 c. à soupe', g: 40 } }],
  ['muesli', 'Muesli sans sucres ajoutés', 'feculents', [360, 10, 60, 6, 8], { portion: { label: '1 bol', g: 45 }, check: 'Certains mueslis contiennent de la cannelle : vérifiez la liste d’ingrédients.' }],
  ['corn_flakes', 'Pétales de maïs', 'feculents', [380, 7, 84, 1, 3], { portion: { label: '1 bol', g: 30 } }],
  ['galettes_riz', 'Galettes de riz soufflé', 'feculents', [385, 8, 80, 3, 3], { portion: { label: '1 galette', g: 8 } }],
  ['polenta_cuite', 'Polenta (cuite)', 'feculents', [70, 1.6, 15, 0.3, 0.8] ],
  ['vermicelles_crus', 'Vermicelles (crus)', 'feculents', [355, 12, 71, 1.5, 3] ],

  // ——— Pains
  ['baguette', 'Pain baguette', 'pains', [270, 9, 55, 1.2, 3], { portion: [{ label: '1/4 de baguette', g: 60 }, { label: '1 tranche', g: 30 }] }],
  ['khobz', 'Pain maison (khobz)', 'pains', [260, 8, 52, 2, 3], { portion: { label: '1 quart', g: 80 } }],
  ['pain_complet', 'Pain complet', 'pains', [245, 9, 44, 2.5, 7], { portion: { label: '1 tranche', g: 35 } }],
  ['pain_mie_complet', 'Pain de mie complet', 'pains', [250, 9, 43, 4, 6], { portion: { label: '1 tranche', g: 25 }, check: 'Certains pains de mie industriels contiennent un peu d’alcool (conservateur) : vérifiez l’étiquette.' }],
  ['pain_pita', 'Pain pita', 'pains', [270, 9, 55, 1.2, 2.5], { portion: { label: '1 pita', g: 60 } }],
  ['tortilla', 'Galette de blé (tortilla)', 'pains', [300, 8, 50, 7, 3], { portion: { label: '1 galette', g: 60 } }],
  ['biscottes', 'Biscottes', 'pains', [405, 11, 75, 6, 4], { portion: { label: '1 biscotte', g: 10 } }],
  ['msemen', 'Msemen', 'pains', [330, 7, 45, 13, 2], { portion: { label: '1 msemen', g: 80 } }],
  ['baghrir', 'Baghrir (crêpe mille trous)', 'pains', [180, 5, 37, 1, 1.5], { portion: { label: '1 baghrir', g: 60 } }],

  // ——— Légumineuses
  ['lentilles_cuites', 'Lentilles (cuites)', 'legumineuses', [115, 9, 17, 0.4, 8], { portion: { label: '1 assiette', g: 200 } }],
  ['pois_chiches', 'Pois chiches (cuits)', 'legumineuses', [140, 7.5, 20, 2.5, 7.5], { portion: { label: '1 portion', g: 150 } }],
  ['haricots_rouges', 'Haricots rouges (cuits)', 'legumineuses', [115, 8, 16, 0.5, 7], { portion: { label: '1 portion', g: 150 } }],
  ['haricots_blancs', 'Haricots blancs (cuits)', 'legumineuses', [110, 7.5, 16, 0.5, 7], { portion: { label: '1 portion', g: 150 } }],
  ['feves', 'Fèves (cuites)', 'legumineuses', [110, 7.6, 16, 0.4, 5] ],
  ['petits_pois', 'Petits pois (cuits)', 'legumineuses', [80, 5, 10, 0.4, 5.5], { portion: { label: '1 portion', g: 150 } }],
  ['houmous', 'Houmous', 'legumineuses', [300, 8, 14, 23, 6], { portion: { label: '2 c. à soupe', g: 40 }, contains: ['cumin'] }],

  // ——— Légumes (crus sauf mention)
  ['tomate', 'Tomate', 'legumes', [18, 0.9, 3, 0.2, 1.2], { portion: { label: '1 tomate', g: 120 } }],
  ['tomates_cerises', 'Tomates cerises', 'legumes', [25, 1, 4, 0.3, 1.5], { portion: { label: '1 poignée', g: 100 } }],
  ['concombre', 'Concombre', 'legumes', [13, 0.6, 2, 0.1, 0.7], { portion: { label: '1/2 concombre', g: 150 } }],
  ['courgette', 'Courgette', 'legumes', [17, 1.2, 2.5, 0.3, 1], { portion: { label: '1 courgette', g: 200 } }],
  ['aubergine', 'Aubergine', 'legumes', [25, 1, 4, 0.2, 2.5], { portion: { label: '1 aubergine', g: 250 } }],
  ['poivron', 'Poivron', 'legumes', [28, 1, 5, 0.3, 2], { portion: { label: '1 poivron', g: 150 } }],
  ['carotte', 'Carotte', 'legumes', [36, 0.8, 7, 0.2, 2.7], { portion: { label: '1 carotte', g: 100 } }],
  ['oignon', 'Oignon', 'legumes', [40, 1.1, 8, 0.1, 1.7], { portion: { label: '1 oignon', g: 100 } }],
  ['ail', 'Ail', 'legumes', [130, 6, 25, 0.5, 2], { portion: { label: '1 gousse', g: 5 } }],
  ['brocoli', 'Brocoli', 'legumes', [34, 2.8, 4, 0.4, 2.6], { portion: { label: '1 portion', g: 200 } }],
  ['chou_fleur', 'Chou-fleur', 'legumes', [25, 2, 3, 0.3, 2], { portion: { label: '1 portion', g: 200 } }],
  ['haricots_verts', 'Haricots verts', 'legumes', [31, 1.8, 4.5, 0.2, 3], { portion: { label: '1 portion', g: 150 } }],
  ['epinards', 'Épinards', 'legumes', [23, 2.9, 1.4, 0.4, 2.2], { portion: { label: '1 portion', g: 150 } }],
  ['salade', 'Salade verte', 'legumes', [14, 1.3, 1.5, 0.2, 1.3], { portion: { label: '1 bol', g: 50 } }],
  ['champignons', 'Champignons de Paris', 'legumes', [22, 3, 2, 0.3, 1.5], { portion: { label: '1 barquette', g: 250 } }],
  ['poireau', 'Poireau', 'legumes', [30, 1.5, 5, 0.3, 2], { portion: { label: '1 poireau', g: 150 } }],
  ['butternut', 'Courge butternut / potiron', 'legumes', [40, 1, 8, 0.1, 2] ],
  ['betterave', 'Betterave (cuite)', 'legumes', [45, 1.7, 8, 0.2, 2.5], { portion: { label: '1 betterave', g: 100 } }],
  ['mais', 'Maïs doux', 'legumes', [90, 3, 15, 1.5, 3], { portion: { label: '1 petite boîte', g: 140 } }],
  ['avocat', 'Avocat', 'legumes', [160, 2, 2, 14.7, 6.7], { portion: { label: '1/2 avocat', g: 70 } }],
  ['olives_vertes', 'Olives vertes', 'legumes', [145, 1, 1, 15, 3], { portion: { label: '10 olives', g: 30 } }],
  ['olives_noires', 'Olives noires', 'legumes', [250, 1.5, 3, 25, 4], { portion: { label: '10 olives', g: 30 } }],
  ['tomates_concassees', 'Tomates concassées (conserve)', 'legumes', [25, 1.2, 4, 0.2, 1.2], { portion: { label: '1/2 boîte', g: 200 } }],
  ['concentre_tomate', 'Concentré de tomate', 'legumes', [80, 4, 13, 0.4, 3], { portion: { label: '1 c. à soupe', g: 15 } }],
  ['fenouil', 'Fenouil', 'legumes', [30, 1.2, 4, 0.2, 2.5] ],
  ['navet', 'Navet', 'legumes', [22, 0.8, 4, 0.1, 2] ],
  ['chou', 'Chou vert / blanc', 'legumes', [28, 1.3, 4.5, 0.2, 2.5] ],
  ['radis', 'Radis', 'legumes', [16, 0.7, 2.5, 0.1, 1.6] ],
  ['celeri', 'Céleri branche', 'legumes', [16, 0.7, 2, 0.2, 1.6] ],
  ['legumes_poelee', 'Poêlée de légumes nature (surgelée)', 'legumes', [45, 2, 6, 1, 3], { portion: { label: '1 portion', g: 200 } }],

  // ——— Fruits
  ['banane', 'Banane', 'fruits', [90, 1.1, 20, 0.3, 2.6], { portion: { label: '1 banane', g: 120 } }],
  ['pomme', 'Pomme', 'fruits', [54, 0.3, 12, 0.2, 2], { portion: { label: '1 pomme', g: 150 } }],
  ['poire', 'Poire', 'fruits', [55, 0.4, 12, 0.2, 3], { portion: { label: '1 poire', g: 160 } }],
  ['orange', 'Orange', 'fruits', [47, 1, 9, 0.2, 2], { portion: { label: '1 orange', g: 150 } }],
  ['clementine', 'Clémentine', 'fruits', [45, 0.8, 9, 0.2, 1.7], { portion: { label: '1 clémentine', g: 70 } }],
  ['fraises', 'Fraises', 'fruits', [33, 0.7, 6, 0.3, 2], { portion: { label: '1 bol', g: 150 } }],
  ['framboises', 'Framboises', 'fruits', [45, 1.2, 5, 0.5, 6.5], { portion: { label: '1 poignée', g: 100 } }],
  ['myrtilles', 'Myrtilles', 'fruits', [57, 0.7, 12, 0.3, 2.4], { portion: { label: '1 poignée', g: 80 } }],
  ['fruits_rouges', 'Fruits rouges (surgelés)', 'fruits', [45, 1, 7, 0.4, 4.5], { portion: { label: '1 poignée', g: 100 } }],
  ['kiwi', 'Kiwi', 'fruits', [60, 1, 11, 0.5, 3], { portion: { label: '1 kiwi', g: 80 } }],
  ['mangue', 'Mangue', 'fruits', [65, 0.8, 14, 0.3, 1.6], { portion: { label: '1/2 mangue', g: 150 } }],
  ['ananas', 'Ananas', 'fruits', [50, 0.5, 11, 0.1, 1.4], { portion: { label: '2 tranches', g: 150 } }],
  ['raisin', 'Raisin', 'fruits', [70, 0.7, 16, 0.2, 1], { portion: { label: '1 grappe', g: 125 } }],
  ['pasteque', 'Pastèque', 'fruits', [30, 0.6, 7, 0.2, 0.4], { portion: { label: '1 tranche', g: 250 } }],
  ['melon', 'Melon', 'fruits', [35, 0.8, 7, 0.2, 1], { portion: { label: '1/2 melon', g: 250 } }],
  ['abricot', 'Abricot', 'fruits', [45, 1, 9, 0.2, 2], { portion: { label: '1 abricot', g: 45 } }],
  ['peche', 'Pêche', 'fruits', [40, 0.8, 9, 0.1, 1.5], { portion: { label: '1 pêche', g: 150 } }],
  ['grenade', 'Grenade (grains)', 'fruits', [80, 1.7, 14, 1.2, 4], { portion: { label: '1/2 grenade', g: 100 } }],
  ['citron', 'Citron (jus)', 'fruits', [25, 0.4, 6, 0.2, 0.3], { portion: { label: '1 c. à soupe', g: 15 } }],
  ['compote', 'Compote sans sucres ajoutés', 'fruits', [60, 0.3, 13, 0.1, 1.5], { portion: { label: '1 gourde', g: 90 } }],

  // ——— Fruits secs
  ['dattes', 'Dattes', 'fruits_secs', [290, 2.5, 66, 0.4, 8], { portion: [{ label: '1 datte', g: 8 }, { label: '3 dattes', g: 24 }] }],
  ['figues_seches', 'Figues sèches', 'fruits_secs', [250, 3.3, 55, 1, 10], { portion: { label: '1 figue', g: 20 } }],
  ['abricots_secs', 'Abricots secs', 'fruits_secs', [240, 3.4, 55, 0.5, 7], { portion: { label: '3 abricots', g: 25 } }],
  ['raisins_secs', 'Raisins secs', 'fruits_secs', [300, 3, 69, 0.5, 4], { portion: { label: '1 c. à soupe', g: 15 } }],
  ['pruneaux', 'Pruneaux', 'fruits_secs', [240, 2.3, 55, 0.4, 7], { portion: { label: '3 pruneaux', g: 30 } }],

  // ——— Oléagineux & graines
  ['amandes', 'Amandes', 'oleagineux', [600, 21, 7, 52, 12], { portion: { label: '1 poignée', g: 20 } }],
  ['noix', 'Noix', 'oleagineux', [680, 15, 7, 65, 6], { portion: { label: '1 poignée', g: 20 } }],
  ['noisettes', 'Noisettes', 'oleagineux', [650, 15, 6, 61, 10], { portion: { label: '1 poignée', g: 20 } }],
  ['cajou', 'Noix de cajou', 'oleagineux', [590, 18, 27, 46, 3], { portion: { label: '1 poignée', g: 20 } }],
  ['pistaches', 'Pistaches', 'oleagineux', [600, 21, 18, 50, 10], { portion: { label: '1 poignée', g: 20 } }],
  ['cacahuetes', 'Cacahuètes grillées', 'oleagineux', [600, 25, 12, 50, 8], { portion: { label: '1 poignée', g: 20 } }],
  ['beurre_cacahuete', 'Beurre de cacahuète', 'oleagineux', [610, 25, 12, 50, 7], { portion: { label: '1 c. à soupe', g: 15 } }],
  ['puree_amande', 'Purée d’amande', 'oleagineux', [630, 22, 6, 55, 10], { portion: { label: '1 c. à soupe', g: 15 } }],
  ['chia', 'Graines de chia', 'oleagineux', [490, 17, 8, 31, 34], { portion: { label: '1 c. à soupe', g: 10 } }],
  ['graines_courge', 'Graines de courge', 'oleagineux', [560, 30, 8, 46, 6], { portion: { label: '1 c. à soupe', g: 10 } }],
  ['tahini', 'Purée de sésame (tahini)', 'oleagineux', [620, 18, 10, 55, 9], { portion: { label: '1 c. à soupe', g: 15 } }],

  // ——— Matières grasses
  ['huile_olive', 'Huile d’olive', 'matieres_grasses', [900, 0, 0, 100, 0], { liquid: true, portion: [{ label: '1 c. à café', g: 5 }, { label: '1 c. à soupe', g: 10 }] }],
  ['huile_colza', 'Huile de colza', 'matieres_grasses', [900, 0, 0, 100, 0], { liquid: true, portion: { label: '1 c. à soupe', g: 10 } }],
  ['margarine', 'Margarine végétale', 'matieres_grasses', [540, 0, 0.5, 60, 0], { portion: { label: '1 noisette', g: 5 } }],

  // ——— Produits sucrés
  ['miel', 'Miel', 'sucres', [320, 0.3, 80, 0, 0], { portion: { label: '1 c. à café', g: 8 } }],
  ['confiture', 'Confiture', 'sucres', [250, 0.4, 60, 0.1, 1], { portion: { label: '1 c. à café', g: 10 } }],
  ['sucre', 'Sucre', 'sucres', [400, 0, 100, 0, 0], { portion: { label: '1 morceau', g: 5 } }],
  ['chocolat_noir', 'Chocolat noir 70 %', 'sucres', [570, 8, 33, 42, 11], { portion: { label: '2 carrés', g: 20 } }],
  ['chocolat_lait', 'Chocolat au lait', 'sucres', [540, 7, 57, 31, 2], { dairy: true, portion: { label: '2 carrés', g: 20 } }],
  ['pate_tartiner', 'Pâte à tartiner noisette', 'sucres', [540, 6, 57, 31, 3], { dairy: true, portion: { label: '1 c. à soupe', g: 15 } }],
  ['biscuits_secs', 'Biscuits secs au beurre', 'sucres', [440, 7, 74, 12, 2], { dairy: true, portion: { label: '4 biscuits', g: 33 } }],
  ['crepe', 'Crêpe nature', 'sucres', [200, 6, 25, 8, 1], { dairy: true, portion: { label: '1 crêpe', g: 60 } }],
  ['gateau_maison', 'Gâteau maison (part)', 'sucres', [380, 6, 50, 17, 1], { dairy: true, portion: { label: '1 part', g: 80 } }],

  // ——— Boissons
  ['eau', 'Eau', 'boissons', [0, 0, 0, 0, 0], { liquid: true, portion: { label: '1 verre', g: 250 } }],
  ['the_menthe_sucre', 'Thé à la menthe sucré', 'boissons', [35, 0, 9, 0, 0], { liquid: true, portion: { label: '1 verre', g: 150 } }],
  ['the_cafe', 'Thé ou café sans sucre', 'boissons', [1, 0.1, 0, 0, 0], { liquid: true, portion: { label: '1 tasse', g: 200 } }],
  ['jus_orange', 'Jus d’orange pressé', 'boissons', [45, 0.7, 10, 0.2, 0.2], { liquid: true, portion: { label: '1 verre', g: 200 } }],
  ['soda', 'Soda sucré', 'boissons', [42, 0, 10.6, 0, 0], { liquid: true, portion: { label: '1 canette', g: 330 } }],
  ['soda_zero', 'Soda zéro', 'boissons', [1, 0, 0, 0, 0], { liquid: true, portion: { label: '1 canette', g: 330 } }],

  // ——— Condiments & sauces
  ['moutarde', 'Moutarde', 'condiments', [150, 7, 4, 11, 3], { portion: { label: '1 c. à café', g: 5 } }],
  ['ketchup', 'Ketchup', 'condiments', [110, 1.5, 25, 0.2, 0.5], { portion: { label: '1 c. à soupe', g: 15 } }],
  ['mayonnaise', 'Mayonnaise', 'condiments', [700, 1, 1.5, 77, 0], { portion: { label: '1 c. à soupe', g: 15 } }],
  ['sauce_tomate', 'Sauce tomate cuisinée', 'condiments', [60, 1.5, 8, 2.5, 1.5], { portion: { label: '1 portion', g: 120 } }],
  ['vinaigre_cidre', 'Vinaigre de cidre', 'condiments', [20, 0, 1, 0, 0], { liquid: true, portion: { label: '1 c. à soupe', g: 15 } }],
  ['sauce_soja', 'Sauce soja', 'condiments', [60, 8, 6, 0.1, 0.8], { liquid: true, portion: { label: '1 c. à soupe', g: 15 }, check: 'La sauce soja fermentée peut contenir un peu d’alcool : choisissez une version certifiée halal.' }],
  ['harissa', 'Harissa', 'condiments', [70, 3, 6, 3, 5], { portion: { label: '1 c. à café', g: 5 }, contains: ['coriandre', 'carvi'] }],
  ['capres', 'Câpres', 'condiments', [25, 2, 2, 0.9, 3] ],
  ['bouillon_legumes', 'Bouillon de légumes (préparé)', 'condiments', [8, 0.3, 1, 0.3, 0], { liquid: true, check: 'Certains bouillons cubes contiennent de la coriandre ou des graisses animales : vérifiez l’étiquette.', contains: ['epices'] }],

  // ——— Épices & aromates (quantités infimes)
  ['cumin', 'Cumin', 'epices', [375, 18, 34, 22, 10], { portion: { label: '1 c. à café', g: 2 } }],
  ['paprika', 'Paprika', 'epices', [280, 14, 20, 13, 35], { portion: { label: '1 c. à café', g: 2 } }],
  ['curcuma', 'Curcuma', 'epices', [310, 10, 44, 3, 21], { portion: { label: '1 c. à café', g: 2 } }],
  ['gingembre', 'Gingembre moulu', 'epices', [335, 9, 58, 4, 14], { portion: { label: '1 c. à café', g: 2 } }],
  ['poivre', 'Poivre noir', 'epices', [250, 10, 39, 3, 25] ],
  ['safran', 'Safran', 'epices', [310, 11, 61, 6, 4] ],
  ['persil', 'Persil frais', 'epices', [36, 3, 3, 0.8, 3.3], { portion: { label: '1 bouquet', g: 20 } }],
  ['menthe', 'Menthe fraîche', 'epices', [44, 3.3, 5, 0.7, 7] ],
  ['basilic', 'Basilic frais', 'epices', [23, 3, 1, 0.6, 1.6] ],
  ['thym', 'Thym / herbes de Provence', 'epices', [280, 9, 27, 7, 37] ],
  ['fleur_oranger', 'Eau de fleur d’oranger', 'epices', [0, 0, 0, 0, 0], { liquid: true }],
  ['cannelle', 'Cannelle', 'epices', [250, 4, 28, 1.2, 53], { contains: ['cannelle'] }],
  ['coriandre', 'Coriandre (fraîche ou graines)', 'epices', [25, 2, 1, 0.5, 2.8], { contains: ['coriandre'] }],
  ['curry', 'Curry en poudre', 'epices', [325, 14, 25, 14, 33], { contains: ['coriandre', 'cannelle', 'curcuma', 'cumin'] }],
  ['ras_el_hanout', 'Ras el-hanout', 'epices', [300, 10, 40, 10, 30], { contains: ['coriandre', 'cannelle', 'cumin'] }],
  ['quatre_epices', 'Quatre-épices / épices à pain d’épices', 'epices', [300, 6, 50, 8, 30], { contains: ['cannelle'] }],
]

export const FOODS: Food[] = FOODS_RAW.map(([id, name, category, [kcal, p, c, f, fiber], extra]) => {
  const { portion, ...rest } = extra ?? {}
  return {
    id,
    name,
    category,
    per100: { kcal, p, c, f, fiber },
    portions: portion ? (Array.isArray(portion) ? portion : [portion]) : undefined,
    ...rest,
  }
})

const BY_ID = new Map(FOODS.map((f) => [f.id, f]))
export const getFood = (id: string) => BY_ID.get(id)

export const CATEGORY_LABEL: Record<FoodCategory, string> = {
  viandes: 'Viandes',
  poissons: 'Poissons',
  oeufs: 'Œufs',
  laitiers: 'Produits laitiers',
  alternatives: 'Alternatives végétales',
  feculents: 'Féculents & céréales',
  pains: 'Pains',
  legumineuses: 'Légumineuses',
  legumes: 'Légumes',
  fruits: 'Fruits',
  fruits_secs: 'Fruits secs',
  oleagineux: 'Oléagineux & graines',
  matieres_grasses: 'Matières grasses',
  sucres: 'Produits sucrés',
  boissons: 'Boissons',
  condiments: 'Condiments & sauces',
  epices: 'Épices & aromates',
}

export const CATEGORY_EMOJI: Record<FoodCategory, string> = {
  viandes: '🍗',
  poissons: '🐟',
  oeufs: '🥚',
  laitiers: '🥛',
  alternatives: '🌱',
  feculents: '🍚',
  pains: '🥖',
  legumineuses: '🫘',
  legumes: '🥦',
  fruits: '🍎',
  fruits_secs: '🌴',
  oleagineux: '🥜',
  matieres_grasses: '🫒',
  sucres: '🍯',
  boissons: '🫖',
  condiments: '🥫',
  epices: '🌿',
}

# Find My Card : étude de faisabilité

## Conclusion

**Un smartphone peut détecter une carte bancaire perdue, mais seulement presque au contact** : quelques
millimètres à quelques centimètres. Il fonctionne comme un détecteur à passer sur les objets, pas comme
un radar qui couvrirait une pièce. Aucun logiciel ne peut changer cela : la carte n'a pas de pile, elle ne répond
que si le champ magnétique du lecteur est assez fort pour l'alimenter.

| Question | Réponse |
|---|---|
| Détecter une carte cachée sous un tissu, dans une poche, un livre | Oui, si l'épaisseur totale est faible |
| Détecter à travers un coussin épais ou un matelas | Non avec un téléphone |
| Afficher une distance ou une direction | Non, le téléphone ne fournit pas ces mesures |
| Android | Oui, c'est la plateforme retenue |
| iPhone | Non pour une application ordinaire (voir § 2) |
| Aller plus loin | Boîtier externe : 5 à 10 cm visés, 25 cm publiés en laboratoire avec une boucle de 40 cm |

Légende des affirmations : **[source]** publié, lien en fin de document ; **[calcul]** reproductible avec
`docs/physique.py` ; **[estimation]** ordre de grandeur à confirmer par mesure.

## 1. Pourquoi la portée est si courte

Une carte sans contact est alimentée par induction à 13,56 MHz. La norme prévoit un champ minimal de
1,5 A/m au niveau de la carte. Or le champ d'une petite boucle s'effondre avec le **cube** de la
distance. Courant nécessaire (en ampères-tours) pour atteindre 1,5 A/m **[calcul]** :

| Rayon de l'antenne | à 2 cm | à 5 cm | à 10 cm | à 15 cm | à 25 cm |
|---|---|---|---|---|---|
| 2 cm (téléphone) | 0,17 | 1,17 | 7,95 | 26 | 118 |
| 4 cm (module du commerce) | 0,17 | 0,49 | 2,34 | 7,0 | 30 |
| 7,5 cm | 0,25 | 0,39 | 1,04 | 2,5 | 9,5 |
| 20 cm | 0,61 | 0,66 | 0,84 | 1,17 | 2,5 |

Avec une antenne de téléphone, passer de 2 à 10 cm demande environ 47 fois plus de courant, donc de
l'ordre de 2 000 fois plus de puissance à antenne égale. **La taille de l'antenne compte bien plus que la puissance.**

## 2. Android et iOS

### Android : ce qui est exploitable

| Possibilité | Utilisation dans l'application |
|---|---|
| `enableReaderMode` (API 19) | Lecture limitée aux types A et B, ceux des cartes bancaires. Les autres technologies ne sont pas cherchées, ce qui raccourcit le cycle d'interrogation |
| `isConnected()` | Vérifié dans le code du framework : interroge réellement la puce (`INfcTag.isPresent`). Base de l'indicateur de stabilité |
| `getNfcAntennaInfo` (API 34) **[source]** | Position réelle de l'antenne, en millimètres, si le fabricant l'a renseignée |
| Accéléromètre | Vérifie que l'utilisateur balaye, sans prétendre mesurer sa vitesse |

Limites : pas d'intensité du signal d'une carte dans l'API publique **[source]**, pas de réglage de
puissance, NFC coupé quand l'écran est éteint, et antenne dont la taille et la place varient selon les modèles.

### iPhone : pourquoi il n'y a pas de version iOS

- La documentation d'Apple indique que `NFCTagReaderSession` ne permet pas de sélectionner les
  identifiants d'applications de paiement **[source]**.
- `NFCPaymentTagReaderSession` existe à partir d'iOS 26, seulement dans l'Union européenne, avec
  des autorisations à demander à Apple **[source]**.
- Je n'ai pas trouvé de source décrivant ce qui se passe exactement quand on présente une Visa ou une Mastercard
  à l'API générale. Un essai sur iPhone avec un compte développeur trancherait.

Une page web ne convient pas non plus : Web NFC ne traite que les étiquettes NDEF, pas les cartes bancaires.

## 3. Traverser les matériaux

À 13,56 MHz, les matériaux non conducteurs sont presque transparents. **C'est l'épaisseur qui compte,
pas la matière.** Le métal, lui, bloque ou désaccorde.

| Obstacle | Téléphone **[estimation]** | Conseil |
|---|---|---|
| Vêtement, doublure, drap | Oui | Plaquer le téléphone |
| Enveloppe, livre, pile de papier | Oui jusqu'à 1 à 3 cm | Procéder par tranches |
| Tiroir ou plateau en bois de 1 à 2 cm | Incertain | Passer à l'intérieur |
| Coussin de canapé, 10 à 15 cm | Non | Retirer le coussin |
| Matelas, 15 à 30 cm | Non | Passer entre matelas et sommier |
| Tiroir métallique, tambour, étui anti-RFID | Non | Inspection visuelle |
| Plusieurs cartes superposées | Dégradé | Les séparer |

L'onglet « Appareil » permet de **mesurer la portée réelle** de votre téléphone avec une autre carte et
des épaisseurs connues. Cette mesure vaut mieux que toute estimation de ce tableau.

## 4. Un indicateur de proximité honnête ?

Aucune distance n'est disponible. Le téléphone sait seulement si la puce répond. L'application affiche
donc la **stabilité du contact** : la part des 3 dernières secondes où la puce a répondu. Une valeur de 100 %
signifie « à portée sans interruption », pas « à 5 mm ».

Le faisceau du radar indique que le lecteur émet. Aucun point n'est placé dans le disque, car cela
suggérerait une direction inexistante.

## 5. Solutions alternatives explorées

| Idée | Verdict |
|---|---|
| Antenne ou répéteur passif collé au téléphone | Gain possible mais dépend de l'accord avec chaque modèle ; à essayer avec le test de portée |
| Magnétomètre | Ne voit pas la carte. Peut repérer l'aimant d'un étui. Intégré comme **expérimental** |
| Caméra et reconnaissance d'image | Utile seulement si la carte est visible. Non retenu |
| Bluetooth, Wi-Fi, UWB | Impossible : une carte bancaire n'émet rien sur ces bandes |
| Modifier la puissance NFC (téléphone rooté) | Écarté : risque matériel et non-conformité radio |
| Second récepteur sur une harmonique (40,68 MHz) | Publié : cartes lues au milieu d'un portique dont les antennes sont espacées de 100 cm **[source]**. Trop complexe pour un objet portable |
| **Mesure de la charge de l'antenne** | Piste la plus intéressante. Une carte accordée modifie l'impédance du lecteur, peut-être avant d'avoir assez d'énergie pour répondre. Le firmware transmet cette mesure brute (AGC) ; son intérêt reste à démontrer |

## 6. Détecteur externe

### Composants

| Lecteur | Pour | Contre |
|---|---|---|
| PN532 | Simple, bon marché | Puissance modeste, pas de mesure de signal exploitable |
| MFRC522 | Très bon marché | Type A seulement, faible portée |
| **PN5180 (retenu)** | Types A et B, plus de puissance, valeur AGC lisible | 5 V nécessaire, pilotage plus délicat |
| ST25R3916 | Mesures d'amplitude et de phase, réglage d'antenne automatique | Modules plus rares ; meilleur candidat pour une version 2 |

### Portée réaliste

| Configuration | Portée |
|---|---|
| Module PN5180, antenne d'origine | 4 à 8 cm **[estimation]** |
| PN5180, boucle de 15 cm bien accordée | 8 à 15 cm **[estimation]** |
| Boucle de 40 cm, amplificateur, 12 V | Environ 25 cm **[source]** |

Un boîtier de poche ne traversera donc pas un matelas. Il rend surtout le balayage plus rapide, grâce
à une surface couverte plus large.

### Plafond réglementaire

Les documents CEPT donnent 42 dBµA/m à 10 m dans la bande 13,553 à 13,567 MHz, et 60 dBµA/m pour la RFID **[source]**.
À vérifier dans la version en vigueur d'EN 300 330 avant toute fabrication. Pour ces limites, la distance
maximale où le champ atteint encore 1,5 A/m, dans un modèle idéal, est **[calcul]** :

| Limite | Boucle de 7,5 cm de rayon | Boucle de 20 cm de rayon |
|---|---|---|
| 42 dBµA/m | 27 cm | 20 cm |
| 60 dBµA/m | 55 cm | 52 cm |

C'est un plafond théorique d'alimentation, pas une portée promise : la réponse de la carte, très
faible, limite avant. Conclusion utile : **un détecteur légal de carte bancaire « à plusieurs mètres » n'est pas réaliste.**

### Coût d'un prototype

| Élément | Prix indicatif |
|---|---|
| Module PN5180 | 5 à 13 $ (annonces relevées en décembre 2026) |
| Carte ESP32 | 5 à 10 € **[estimation]** |
| Batterie, chargeur et convertisseur 5 V | 8 à 12 € **[estimation]** |
| Buzzer, LED, fil, boîtier | 5 à 10 € **[estimation]** |
| **Total** | **environ 25 à 45 €**, hors port |

Un produit vendu demanderait en plus des essais de conformité radio (directive RED), bien plus coûteux que le prototype.

## 7. Suite recommandée

1. Mesurer la portée réelle de votre téléphone avec l'application.
2. Si elle est inférieure à 2 cm ou si le balayage est trop lent, assembler le boîtier PN5180.
3. Relever la valeur AGC avec et sans carte à 5, 10, 15 et 20 cm. Si l'écart dépasse nettement le
   bruit au-delà de la portée de lecture, développer cette piste, de préférence sur ST25R3916.

Dans tous les cas, **faites opposition ou bloquez la carte dans l'application de votre banque** dès sa
perte : la recherche peut continuer ensuite.

## Sources

- Android : [NfcAdapter](https://developer.android.com/reference/android/nfc/NfcAdapter), [NfcAntennaInfo](https://developer.android.com/reference/android/nfc/NfcAntennaInfo), [AvailableNfcAntenna](https://developer.android.com/reference/android/nfc/AvailableNfcAntenna)
- Apple : [NFCTagReaderSession](https://developer.apple.com/documentation/corenfc/nfctagreadersession), [NFCPaymentTagReaderSession](https://developer.apple.com/documentation/corenfc/nfcpaymenttagreadersession), [forum 835972](https://developer.apple.com/forums/thread/835972)
- Portée de 25 cm : [Kirschenbaum et Wool, USENIX Security 2006](https://www.usenix.org/legacy/events/sec06/tech/full_papers/kirschenbaum/kirschenbaum_html/index.html) (résumé consulté)
- Portique à harmoniques : [Habraken et al., RFIDSec 2015](https://research.birmingham.ac.uk/en/publications/an-rfid-skimming-gate-using-higher-harmonics/) (résumé consulté)
- Limites radio : [CEPT, document 228](https://docdb.cept.org/download/228), [CEPT, document 2153](https://docdb.cept.org/download/2153), [EN 300 330 V2.1.1](https://www.etsi.org/deliver/etsi_en/300300_300399/300330/02.01.01_60/en_300330v020101p.pdf) (extraits consultés, pas les textes complets)
- Prix du PN5180 : [Elechouse](https://www.elechouse.com/product/pn5180-nfc-module/), [AliExpress](https://www.aliexpress.us/item/2251832654536746.html)

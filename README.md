# MyFit Routine 🌿

Votre assistante sportive personnelle, douce et bienveillante, pour vos séances en salle (pensée pour les salles Basic-Fit).

Application web installable (PWA) : elle fonctionne sur iPhone, Android et ordinateur, **hors connexion**, **sans compte**, **sans publicité**, **sans abonnement** et **sans intelligence artificielle payante**. Toutes vos données restent sur votre appareil.

> Ce dépôt contient aussi **[Find My Card](find-my-card/README.md)**, une application Android indépendante pour retrouver une carte bancaire sans contact.

---

## 1. Ce que fait l’application

| Onglet | Contenu |
|---|---|
| **Accueil** | Message de bienvenue, date, « Créer ma séance du jour », « Reprendre ma dernière séance », séances de la semaine, temps d’activité, objectif hebdomadaire, suggestion de séance adaptée à votre récupération, zones travaillées cette semaine (carte du corps), favoris, dernières activités, message bienveillant. |
| **Entraînement** | Générateur de séance sur mesure (durée de 15 à 90 min, zones à travailler sur une silhouette interactive face/dos, objectif du jour, énergie, intensité, matériel). Séances rapides, création manuelle, séances enregistrées et favorites (dupliquer, supprimer), planning, chronomètre. |
| **Exercices** | 83 exercices documentés (presse, leg extension, leg curl assis/allongé, abducteurs, adducteurs, hip thrust, glute machine, chest press, shoulder press, pec deck, tirages, poulies, Smith machine, banc, haltères, kettlebell, machine à abdos, tapis, elliptique, vélo, rameur, StairMaster, tapis de sol…). Recherche + filtres (muscle, équipement, difficulté, type), favoris. Fiche complète : noms FR/EN, illustration de la machine, animation du mouvement, muscles principaux/secondaires, difficulté, réglage, position de départ, étapes, respiration, erreurs fréquentes, précautions, alternatives, vos performances. |
| **Progression** | Historique complet, graphiques (séances par semaine/mois, temps, évolution des charges par exercice, endurance, répartition des zones, régularité, ressenti), calendrier mensuel. |
| **Profil** | Informations et objectifs modifiables, machines disponibles et photos de votre salle, planning, suivi corporel facultatif, accomplissements, préférences (thème clair/sombre, mode débutante, son, vibration, écran allumé), sauvegarde/export/import/suppression des données. |

**Mode séance en direct** : exercice en cours, visuel de la machine ou animation du mouvement, consignes, séries/répétitions prévues, charge de la dernière séance, saisie de la charge et des répétitions, bouton de validation par série, **chronomètre de récupération automatique** (+15 s / −15 s / passer), son à la fin du repos, barre de progression, temps écoulé et temps restant estimé, pause/reprise, remplacer un exercice, **« Machine occupée »** (exercice équivalent sur une autre machine ou « le faire plus tard »), passer un exercice, ressenti (trop facile / adapté / difficile / trop difficile / inconfort). **La séance est sauvegardée à chaque action** : si vous fermez l’application par erreur, vous la retrouvez telle quelle.

**Suivi des charges** : l’application mémorise vos charges et répétitions, vous les rappelle, et ne propose une petite augmentation (≈ 5 %, arrondie à l’incrément de la machine) **que** si toutes vos répétitions ont été atteintes **et** que votre ressenti n’était pas « difficile ». Sans ressenti renseigné, elle attend deux séances réussies. Elle propose d’alléger si c’était trop difficile ou douloureux. Elle ne donne **jamais** de poids de départ universel et n’impose jamais rien.

**Moteur de séances (100 % local)** : échauffement adapté (cardio doux + mobilisation ciblée), exercices principaux (polyarticulaires d’abord, isolation ensuite, gainage en fin), cardio selon l’objectif, retour au calme avec étirements des zones travaillées. Séries, répétitions et récupération dépendent de l’objectif du jour, de l’intensité, du niveau et de l’énergie. Il tient compte de votre historique : un muscle très sollicité dans les 48 h est évité ou allégé, et l’application vous l’explique.

---

## 2. Ouvrir l’application sur votre ordinateur

1. Installez **Node.js** (version « LTS ») depuis <https://nodejs.org> — un installateur classique, « Suivant » jusqu’au bout.
2. Ouvrez le dossier `myfit-routine` dans un terminal :
   - **Mac** : clic droit sur le dossier → *Services* → *Nouveau terminal au dossier*.
   - **Windows** : ouvrez le dossier, tapez `cmd` dans la barre d’adresse puis Entrée.
3. Tapez (une seule fois) :
   ```
   npm install
   ```
4. Puis, à chaque fois que vous voulez lancer l’application :
   ```
   npm run dev
   ```
5. Ouvrez <http://localhost:5173> dans votre navigateur.

> Sur l’ordinateur, l’application fonctionne parfaitement en local. Pour l’utiliser **sur votre iPhone**, le plus simple est de la mettre en ligne gratuitement (étape suivante) : une PWA a besoin d’une adresse sécurisée (https) pour s’installer et fonctionner hors connexion.

---

## 3. La mettre en ligne gratuitement

Commencez par fabriquer la version finale :
```
npm run build
```
Cela crée un dossier **`dist`** : c’est l’application complète, prête à être hébergée.

### Option A — la plus simple : Netlify Drop (gratuit, sans ligne de commande)
1. Allez sur <https://app.netlify.com/drop> et créez un compte gratuit.
2. **Glissez-déposez le dossier `dist`** dans la page.
3. Netlify vous donne une adresse du type `https://nom-au-hasard.netlify.app`. Vous pouvez la renommer dans *Site configuration → Change site name*.
4. Pour une mise à jour : refaites `npm run build` puis glissez à nouveau `dist` dans l’onglet *Deploys* de votre site.

### Option B — GitHub Pages (gratuit)
1. Créez un dépôt sur GitHub et envoyez-y le projet.
2. Dans *Settings → Pages*, choisissez « GitHub Actions » et utilisez le modèle « Static HTML » en indiquant le dossier `dist` (ou publiez le contenu de `dist` sur une branche `gh-pages`).
   L’application fonctionne dans un sous-dossier (`https://votre-nom.github.io/myfit-routine/`) sans réglage supplémentaire.

### Option C — Cloudflare Pages ou Vercel (gratuits)
Connectez votre dépôt, commande de build `npm run build`, dossier de sortie `dist`.

> Héberger l’application ne transmet **aucune** donnée personnelle : le serveur ne fait que distribuer les fichiers de l’application. Vos séances restent dans votre téléphone.

---

## 4. L’installer sur l’écran d’accueil de votre iPhone

1. Ouvrez l’adresse de votre application dans **Safari** (pas Chrome : sur iPhone, seul Safari permet l’installation la plus fiable).
2. Touchez le bouton **Partager** (carré avec une flèche vers le haut).
3. Choisissez **« Sur l’écran d’accueil »**, puis **Ajouter**.
4. Ouvrez l’application depuis sa nouvelle icône : elle s’affiche en plein écran, comme une application de l’App Store, et fonctionne **sans connexion** (pratique au sous-sol de la salle).

---

## 5. Sauvegarder vos données

Vos données sont enregistrées automatiquement dans le téléphone. Pour ne jamais les perdre (changement de téléphone, effacement de Safari…) :

1. **Profil → Données & confidentialité → Exporter une sauvegarde (JSON)**.
2. Sur iPhone, choisissez **« Enregistrer dans Fichiers »** → *iCloud Drive* (ou envoyez-vous le fichier par e-mail).
3. Pour restaurer : **Importer une sauvegarde** et sélectionnez le fichier (mode *Remplacer* ou *Fusionner*).

Vous pouvez aussi **exporter l’historique en CSV** (ouvrable dans Excel / Numbers) et **supprimer toutes vos données** au même endroit.

👉 Conseil : exportez une sauvegarde une fois par mois.

---

## 6. Renommer l’application

Le nom est défini à **un seul endroit** : `src/config/app.ts`

```ts
export const APP_NAME = 'MyFit Routine'   // nom complet
export const APP_SHORT_NAME = 'MyFit'     // nom sous l’icône
```
Modifiez ces lignes, puis refaites `npm run build` (et remettez le dossier `dist` en ligne). Le nouveau nom apparaît partout : titre, écran d’accueil, icône installée.

---

## 7. Limitations connues sur iPhone (et solutions retenues)

| Limitation iOS / Safari | Solution dans l’application |
|---|---|
| **Pas de vibration** : Safari sur iPhone ne prend pas en charge l’API de vibration. | Un **signal sonore** doux retentit à la fin de la récupération. Le réglage « Vibration » fonctionne sur Android. |
| **Le bouton silencieux de l’iPhone coupe le son** des applications web. | Désactivez le mode silencieux pendant la séance si vous voulez le signal, ou gardez un œil sur le grand compte à rebours. |
| **Pas de son ni de minuteur en arrière-plan** : iOS met en pause une application web quand elle n’est plus à l’écran. | Les chronomètres sont basés sur l’heure réelle : en revenant dans l’application, le temps est juste et la séance continue. L’option « Garder l’écran allumé » (iOS 16.4+) évite la mise en veille pendant la séance. |
| **Pas de notifications** sans serveur d’envoi. | Volontairement non activées : elles nécessiteraient de transmettre des données à un service externe. |
| **Effacement possible des données** d’un site non installé après plusieurs semaines sans visite. | Installez l’application sur l’écran d’accueil (les applications installées sont protégées) et **exportez une sauvegarde régulièrement**. L’application demande aussi le « stockage persistant » au navigateur. |
| Les photos prises avec l’iPhone peuvent être lourdes. | Elles sont automatiquement redimensionnées (1280 px) avant d’être enregistrées. |

---

## 8. Photos et illustrations

- **Aucune photographie externe n’est utilisée** et aucun lien d’image n’a été inventé : faute de pouvoir vérifier de manière fiable la source et la licence de photos de machines, l’application utilise des **illustrations schématiques vectorielles (SVG) créées spécialement pour elle**, et une **animation du mouvement** (silhouette qui passe de la position de départ à la position d’arrivée). C’est indiqué sur chaque visuel (« Illustration schématique »).
- Ces illustrations font partie du code de l’application : vous pouvez les utiliser librement.
- **Ajoutez vos propres photos** des machines de votre salle : depuis la fiche d’un exercice (« Ajouter la photo de ma machine ») ou *Profil → Mes machines*. Elles remplacent l’illustration partout et restent sur votre appareil.
- Polices : *Plus Jakarta Sans* et *Fraunces* (licence SIL Open Font License), intégrées à l’application. Icônes : *Lucide* (licence ISC).

---

## 9. Confidentialité

- Données stockées uniquement dans le navigateur de votre appareil (IndexedDB).
- Aucun compte, aucune publicité, aucun traceur, aucune requête vers un service externe.
- Suivi corporel **désactivé par défaut**, entièrement facultatif ; vous choisissez chaque mesure suivie (le poids et les photos ne sont pas suivis tant que vous ne les activez pas).
- La progression n’est jamais évaluée uniquement par le poids ou l’apparence : énergie, sommeil, humeur, régularité, charges et ressenti comptent tout autant.

> ⚠️ Cette application ne remplace pas l’avis d’un médecin, d’un kinésithérapeute ou d’un coach. En cas de douleur, arrêtez l’exercice et demandez conseil à un professionnel.

---

## 10. Pour les curieux : technique

- **React 19 + TypeScript + Vite**, **Tailwind CSS 4**, **Lucide** (icônes), **Recharts** (graphiques), **Dexie / IndexedDB** (stockage), **vite-plugin-pwa / Workbox** (hors connexion).
- Navigation par `#/` (HashRouter) : fonctionne sur n’importe quel hébergement statique, même dans un sous-dossier.

```
src/
  config/app.ts          ← nom de l’application
  data/                  ← muscles, équipements, objectifs, bibliothèque d’exercices (exercises/*.ts)
  engine/                ← moteur local : générateur de séances, récupération, progression des charges,
                           planification, statistiques, accomplissements (+ tests unitaires)
  db/                    ← base IndexedDB (Dexie), modèles, actions (séance en cours, export/import…)
  components/            ← design system (ui/), carte anatomique SVG, illustrations, graphiques…
  pages/                 ← Accueil, Créer ma séance, Aperçu, Séance en direct, Bilan, Exercices,
                           Fiche exercice, Progression, Profil, Machines, Suivi corporel, Données,
                           Planning, Outils, Accomplissements, Questionnaire de bienvenue
tests/e2e.mjs            ← test de bout en bout (navigateur, émulation iPhone)
```

### Commandes
| Commande | Rôle |
|---|---|
| `npm run dev` | Lancer en développement (http://localhost:5173) |
| `npm run build` | Construire la version finale dans `dist/` |
| `npm run preview` | Tester la version finale (http://localhost:4173) |
| `npm test` | Tests unitaires du moteur (génération, récupération, charges, planning…) |
| `npm run e2e` | Parcours complet dans un vrai navigateur (nécessite `npm run preview` lancé et Playwright) |

Le test de bout en bout vérifie : questionnaire, sélection anatomique, génération, modification de séance, favoris, séance en direct, chronomètre de récupération, restauration après fermeture, machine occupée, pause, bilan, historique, graphiques, calendrier, persistance, recherche, export JSON/CSV, suppression, import, fonctionnement hors connexion, planning sur 4 semaines, minuteur et mode sombre.

---

# 🥗 MyFit Nutrition (application complémentaire)

Une seconde application, **indépendante** (sa propre icône, ses propres données), installée à l’adresse **`…/myfit-routine/nutrition/`**. Code dans le dossier `nutrition/`.

## Ce qu’elle fait
- **Journal du jour** : petit-déjeuner, déjeuner, collation, dîner ; calories, protéines, glucides, lipides, fibres ; eau ; note du jour ; « Copier la journée d’hier » ; option **Jour de sport** (+150 kcal, surtout en glucides).
- **Ajout d’aliments** : recherche dans une base de ~200 aliments courants (valeurs moyennes pour 100 g), recettes, récents, **scan de code-barres** (caméra de l’iPhone) via **Open Food Facts**, ou création manuelle depuis l’étiquette.
- **Halal & sans alcool, toujours** : aucun produit à base de porc ou d’alcool dans la base ni dans les menus ; viandes signalées « à acheter certifiées halal » ; analyse des produits scannés (porc, lard, jambon, gélatine, alcool, vin, rhum, kirsch, présure, E120, E471…) avec trois niveaux : *non halal*, *à vérifier*, *label halal*.
- **Ingrédients bannis** (par défaut **cannelle** et **coriandre**, liste modifiable) : exclus de la base, des recettes et des menus, **y compris cachés** dans les mélanges (curry, ras el-hanout, garam masala, quatre-épices, pain d’épices, spéculoos, harissa, chermoula…). Un produit scanné qui mentionne des « épices » non détaillées est signalé.
- **Produits laitiers** : *sans limite*, *à limiter* (maximum par jour) ou *à éviter*. Compteur du jour, rappel bienveillant, menus qui respectent la limite.
- **Objectifs** calculés (formule de Mifflin-St Jeor × activité, déficit doux de 10 à 15 % au maximum, jamais sous le métabolisme de base, protéines adaptées) ou saisis à la main (par exemple ceux d’un·e diététicien·ne). Option pour masquer les calories.
- **Menus** du jour ou de la semaine : ~40 recettes (dont couscous, tajine, harira, kefta, shakshuka…), quantités ajustées automatiquement à vos besoins, « Changer » un plat, « J’ai mangé ça » qui note le repas dans le journal, **liste de courses** cochable et copiable.
- **Progrès** : énergie et protéines par jour, hydratation, poids (facultatif), jours où les laitiers ont été maîtrisés — sans jugement.
- **Sauvegarde** : export/import JSON, export CSV, suppression des données, mode sombre, hors connexion.

## Confidentialité
Tout reste sur le téléphone. **Seul le code-barres** d’un produit scanné est envoyé à Open Food Facts (base publique, gratuite, sans compte, données sous licence ODbL) ; la fiche est ensuite gardée sur le téléphone et fonctionne hors connexion.

## Installer sur l’iPhone
Ouvrez `https://slounaci-ops.github.io/myfit-routine/nutrition/` dans Safari → **Partager** → **Sur l’écran d’accueil**. La première fois, autorisez l’accès à la caméra pour scanner.

## Limites à connaître
- Les valeurs de la base sont des **moyennes indicatives** ; pour un produit précis, scannez-le.
- L’analyse halal des produits scannés repose sur la liste d’ingrédients publiée par Open Food Facts : elle peut être incomplète ou erronée. **Seul un label halal est une garantie.**
- Le scan nécessite une connexion internet (la saisie manuelle fonctionne toujours).
- Sur iPhone, les applications installées sur l’écran d’accueil ont chacune leur propre stockage : MyFit et Nutrition ne partagent pas leurs données (pensez à cocher « Jour de sport » dans Nutrition).
- Cette application ne remplace pas l’avis d’un médecin ou d’un·e diététicien·ne.

## Commandes
| Commande | Rôle |
|---|---|
| `npm run dev:nutrition` | Lancer Nutrition en développement (http://localhost:5174) |
| `npm run build` | Construire les deux applications dans `dist/` (Nutrition dans `dist/nutrition/`) |
| `npm test` | Tests unitaires des deux applications |
| `node tests/e2e-nutrition.mjs` | Parcours complet de Nutrition (avec `npm run preview` lancé) |

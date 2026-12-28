# The Dragon Experience — gestion du sponsoring

Application web de recherche de partenaires, de rédaction de dossiers, de suivi budgétaire et d'organisation. Elle est indépendante de MyFit Routine, présente dans le même dépôt.

## Démarrer sur un ordinateur

Prérequis : [Node.js](https://nodejs.org) 22 ou plus récent.

```bash
cd dragon
npm ci
cp .env.example .env     # facultatif : sans valeur, mode démonstration
npm run build
npm start
```

Ouvrez <http://localhost:3000>. Le premier écran crée le compte administrateur. La base, les 76 prospects et pistes, les deux budgets, les offres et la checklist sont créés automatiquement. Pour modifier le code : `npm run dev`.

Commencez par **Informations de l'événement** : structure, responsable, téléphone et email alimentent tous les documents. Une information absente apparaît sous la forme « [À compléter : …] ».

## Configurer les API

Les clés se placent dans `.env`, sur le serveur, puis on redémarre. Elles ne sont jamais envoyées au navigateur.

| Variable | Rôle |
|---|---|
| `ANTHROPIC_API_KEY` | Rédaction, recherche web et assistant. Clé à créer sur <https://platform.claude.com>. Service payant à l'usage. |
| `TAVILY_API_KEY` | Facultatif. Remplace la recherche web de Claude. |
| `DATABASE_URL` | PostgreSQL ou Supabase. Vide : base embarquée dans `data/pg`. |
| `DATABASE_SSL`, `DATABASE_CA_CERT` | Connexion chiffrée à une base distante, avec vérification du certificat. |
| `APP_URL` | Adresse publique du site. |
| `SETUP_TOKEN` | Code exigé pour créer le premier compte. **Indispensable sur un site public.** |
| `MAX_UPLOAD_MB` | Taille maximale d'un fichier importé. |

Le modèle, le plafond mensuel de dépenses et la durée du cache se règlent dans **Paramètres**. Le modèle proposé par défaut, Claude Opus 5.6, impose une conservation des données de 30 jours chez Anthropic. Si un filtre de sécurité refuse une demande à tort, l'API la relance sur un autre modèle. Le coût affiché est une estimation ; la facture d'Anthropic fait foi.

### Mode démonstration (sans clé)

Tout fonctionne sauf l'IA. Les documents partent de modèles par secteur. La recherche interroge seulement l'[annuaire public des entreprises](https://recherche-entreprises.api.gouv.fr), gratuit : adresse légale et SIREN, jamais d'email ni de téléphone.

### Fiabilité des recherches

Chaque valeur doit être rattachée à une source consultée. Le serveur relit cette source : un email ou un téléphone absent de la page est écarté, une source illisible donne « À confirmer ». Rien n'est enregistré sans cocher puis valider. Une saisie manuelle n'est jamais remplacée sans être cochée. Relisez malgré tout chaque coordonnée avant de vous en servir.

## Mettre en ligne

**Serveur Node (VPS, Render, Railway…)** : `npm ci && npm run build`, puis `npm start`, derrière un accès HTTPS. Avec la base embarquée, prévoyez un disque persistant pour `data/` et un seul processus. Définissez `SETUP_TOKEN` et `APP_URL`.

**Vercel et Supabase** :
1. Créez un projet Supabase, de préférence dans une région européenne. Copiez l'adresse « Session pooler ».
2. Dans Vercel, importez le dépôt avec `dragon` comme *Root Directory*.
3. Renseignez `DATABASE_URL`, `DATABASE_SSL=true`, `DATABASE_CA_CERT` (certificat fourni par Supabase), `SETUP_TOKEN`, `APP_URL` et les clés API.
4. Déployez : les tables se créent au premier accès. Les tables sont fermées à l'API publique de Supabase.

Vercel limite la taille des fichiers envoyés et la durée des requêtes : une recherche par IA peut durer plusieurs minutes. Un serveur Node classique est plus confortable. GitHub Pages ne convient pas, car l'application a besoin d'un serveur.

## Accès

| Rôle | Droits |
|---|---|
| Lecture seule | Consulter et exporter les documents |
| Collaborateur | + tâches, calendrier, échanges, import et modification de documents |
| Chargé de sponsoring | + fiches, recherches, génération, contributions, suppression |
| Organisateur | + informations générales, budget, offres, droits, réglages |
| Administrateur | + comptes, plafond d'IA, sauvegardes, purge, nouvel événement |

## Sauvegarde et données personnelles

- **Paramètres → Télécharger une sauvegarde** produit un fichier complet, sans comptes ni mots de passe. Faites-le régulièrement. La restauration remplace toutes les données.
- Supprimer une fiche efface ses contacts, documents et échanges. **Purger les prospects clos** retire les interlocuteurs devenus inutiles. Les anciennes sauvegardes contiennent encore ces données : supprimez-les aussi.
- L'application limite la collecte aux coordonnées professionnelles publiques. L'information des personnes contactées et le registre des traitements restent à votre charge.

## Limites connues

- Aucun mail n'est envoyé par l'application : elle ouvre un brouillon dans votre messagerie, sans pièce jointe, et vous consignez l'envoi.
- L'image de signature n'est pas une signature électronique qualifiée. Les conventions générées doivent être relues par un professionnel du droit.
- Le contrôle des promesses (image de Machida, gala, réseaux sociaux…) repère des formulations courantes ; il ne remplace pas une relecture.
- La fiscalité du cachet n'est pas calculée : les lignes prévues au budget sont à renseigner après vérification.

## Tests

```bash
npm run typecheck
npm test                 # calculs, documents, garde-fous
npm run build && npm run test:e2e   # 18 scénarios d'acceptation dans un navigateur
```

Le test de bout en bout demande Playwright (`npm i -D playwright && npx playwright install chromium`). Il utilise une base neuve et de faux services d'IA, jamais vos données.

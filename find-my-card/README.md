# Find My Card

Application Android qui transforme le téléphone en détecteur de carte bancaire sans contact, à passer
**au contact des objets** (quelques millimètres à quelques centimètres). Interface en français, hors ligne.

> Carte perdue ? Bloquez-la d'abord dans l'application de votre banque, puis cherchez.

Pourquoi cette portée, pourquoi pas d'iPhone : [étude de faisabilité](docs/ETUDE-FAISABILITE.md).

| Accueil | Recherche | Détection | Inspection guidée |
|---|---|---|---|
| ![](docs/captures/1-accueil.png) | ![](docs/captures/2-recherche.png) | ![](docs/captures/3-detection.png) | ![](docs/captures/6-inspection.png) |

Ces captures viennent des tests automatiques, où la puce NFC est simulée.

## État des fonctions

| Fonction | État |
|---|---|
| Détection NFC, son, vibration, radar animé | Opérationnel dans le code, **à valider sur téléphone réel** |
| Stabilité du contact (pas une distance) | Idem |
| Recherche guidée (8 pièces, 28 zones), historique | Opérationnel, testé |
| Test de compatibilité, test de portée | Opérationnel dans le code, à valider sur téléphone réel |
| Position de l'antenne | Android 14 et plus, si le fabricant l'a renseignée |
| Reconnaissance d'une carte de paiement | Facultative, désactivée par défaut |
| Détecteur de fermoir aimanté | **Expérimental** : ne détecte pas la carte |
| Détecteur externe Bluetooth | **Expérimental** : [firmware](firmware/README.md) compilé, jamais essayé sur matériel |

## Installer sur un téléphone

Il faut Android 8 ou plus récent, avec NFC.

**Avec le fichier APK** : copiez-le sur le téléphone, ouvrez-le, puis autorisez l'installation depuis cette source.

**Depuis le code**, avec Android Studio : ouvrez le dossier `find-my-card`, branchez le téléphone
(débogage USB activé), puis cliquez sur Run. En ligne de commande :

```bash
cd find-my-card
echo "sdk.dir=/chemin/vers/Android/Sdk" > local.properties
./gradlew :app:installDebug
```

## Premier essai (5 minutes)

1. Retirez une éventuelle coque contenant une carte ou du métal.
2. **Appareil > Tester la lecture** : posez une *autre* carte bancaire au dos et repérez l'endroit qui répond.
3. **Appareil > Mesurer votre portée** : intercalez un livre d'épaisseur connue et augmentez.
4. Cachez la carte dans une poche et retrouvez-la avec **Pièces > Vêtements et sacs**.

Pour bien chercher : téléphone à plat, au contact, environ 8 cm par seconde, en bandes qui se chevauchent.

## Confidentialité

- **Pas de permission Internet** : l'application ne peut rien envoyer. Un test automatique le vérifie.
- Aucun numéro, nom, date ou identifiant de puce n'est lu, affiché ou enregistré.
- Par défaut, aucune commande n'est envoyée à la carte : seule sa présence est contrôlée.
- L'option « Reconnaître les cartes de paiement » envoie une seule commande de sélection de l'annuaire (PPSE).
  Seul le code de résultat est utilisé, puis la réponse est effacée. Ce n'est pas une transaction.
- L'historique contient des zones, dates et durées. Il est exclu des sauvegardes.

## Architecture

```
core/      Logique pure en Kotlin, sans Android : contact, plan de recherche, historique, trame BLE
app/       Application Android (Kotlin, Jetpack Compose)
  hardware/  NFC, son et vibration, capteurs, client Bluetooth
  ui/        Écrans et radar
firmware/  Détecteur externe ESP32 + PN5180
docs/      Étude, calculs, captures
```

Kotlin natif a été choisi car le mode lecteur NFC, la position de l'antenne et le contrôle de présence
sont des API Android directes : un cadriciel multiplateforme n'aurait ajouté qu'une couche, sans apporter iOS.

## Tests

```bash
./gradlew :core:test :app:testDebugUnitTest :app:lintDebug
g++ -std=c++17 -Wall -Wextra -Werror firmware/test/test_detector.cpp -o /tmp/t && /tmp/t
python3 docs/physique.py
```

- `core` : 13 tests de logique.
- `app` : 7 parcours sur la vraie activité, avec une puce NFC simulée (détection, perte, arrêt en
  arrière-plan, guidage, historique, portée, NFC éteint, absence d'accès Internet).
- Non couverts : radio NFC réelle, son et vibration ressentis, Bluetooth réel.

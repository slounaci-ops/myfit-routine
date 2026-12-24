# Détecteur externe (expérimental)

ESP32 + lecteur PN5180, relié à l'application en Bluetooth LE. Le code compile pour ESP32 et sa logique
est testée sur PC, mais **il n'a jamais tourné sur un montage réel**. Attendez-vous à une mise au point.

## Câblage

| PN5180 | ESP32 |
|---|---|
| 5V | 5V (VIN) |
| 3.3V | 3V3 |
| GND | GND |
| SCK / MISO / MOSI | GPIO 18 / 19 / 23 |
| NSS | GPIO 5 |
| BUSY | GPIO 16 |
| RST | GPIO 17 |

Buzzer actif : GPIO 25, via un transistor s'il consomme plus de 10 mA. LED : GPIO 2 (souvent intégrée).
Vérifiez l'étiquetage de votre module avant d'alimenter. Sur les ESP32-WROVER, GPIO 16 et 17 sont
occupés : changez `PIN_BUSY` et `PIN_RST` dans `src/main.cpp`.

## Installation

Avec [PlatformIO](https://platformio.org) : `cd firmware && pio run -t upload && pio device monitor`.

La compilation a été vérifiée avec `arduino-cli` et le cœur ESP32 2.0.17 ; `platformio.ini`
cible la même génération mais n'a pas pu être essayé.

## Utilisation

1. Allumez le boîtier loin de tout métal et de toute carte : il s'étalonne sur 32 mesures.
2. Dans l'application : **Appareil > Laboratoire > Connecter** (Android 12 ou plus).
3. Balayez. Une détection exige deux réponses sur trois essais. Le buzzer fonctionne aussi sans téléphone.

Les réponses des cartes ne sont jamais lues : le firmware consulte seulement leur nombre d'octets.

## Trame Bluetooth (7 octets)

`version=1 | drapeaux | AGC u16 LE | référence u16 LE | séquence`

Drapeaux : 1 = type A répond, 2 = type B répond, 4 = étalonnage, 8 = module en panne.
L'AGC est une mesure brute, sans unité. Le métal la modifie aussi : elle n'est pas une détection.

## Antenne et réglementation

Une boucle plus grande n'apporte rien sans adaptation : il faut l'accorder à 13,56 MHz (condensateurs,
analyseur type NanoVNA, guide d'antenne NXP AN11740). N'ajoutez pas d'amplificateur : le montage pourrait dépasser
les limites d'émission (voir l'[étude](../docs/ETUDE-FAISABILITE.md)). Éloignez-le des personnes portant un implant médical.

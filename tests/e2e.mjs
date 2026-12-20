/**
 * Test de bout en bout (navigateur réel, émulation iPhone).
 * Prérequis : `npm run build && npm run preview` (port 4173).
 * Lancement : `npm run e2e` — les captures sont écrites dans tests/screenshots.
 */
import { createRequire } from 'node:module'
import fs from 'node:fs'

const require = createRequire(import.meta.url)
let pw
try {
  pw = require('playwright')
} catch {
  pw = require('/opt/node22/lib/node_modules/playwright')
}
const { chromium, devices } = pw

const URL = process.env.APP_URL ?? 'http://localhost:4173/'
const SHOTS = new globalThis.URL('./screenshots/', import.meta.url).pathname
fs.mkdirSync(SHOTS, { recursive: true })

const errors = []
let step = 0
const ok = (m) => console.log(`✔ ${++step}. ${m}`)
function assert(c, m) {
  if (!c) throw new Error('ÉCHEC : ' + m)
}

const browser = await chromium.launch()
const ctx = await browser.newContext({ ...devices['iPhone 13'], acceptDownloads: true })
const page = await ctx.newPage()
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()))
const shot = (n) => page.screenshot({ path: SHOTS + n + '.png' })
const click = (text) => page.getByRole('button', { name: text, exact: false }).first().click()

try {
  await page.goto(URL)
  await page.getByText('Personnaliser mon expérience').waitFor()
  await shot('01-bienvenue')
  ok('Écran de bienvenue au premier lancement')

  await click('Personnaliser mon expérience')
  await page.getByPlaceholder('Votre prénom').fill('Camille')
  await page.locator('input[inputmode="numeric"]').first().fill('34')
  await click('Continuer')
  await click('Débutante')
  await click('Continuer')
  await click('Continuer')
  await click('Me tonifier')
  await click('Travailler mes fessiers')
  await click('Améliorer ma posture')
  await shot('02-objectifs')
  await click('Continuer')
  await page.locator('path[data-zone="abdominaux"]').first().click()
  await page.getByRole('tab', { name: 'Dos' }).click()
  await page.locator('path[data-zone="fessiers"]').first().click()
  assert((await page.locator('path[data-zone="fessiers"][aria-pressed="true"]').count()) === 2, 'zone fessiers sélectionnée (les deux côtés colorés)')
  await shot('03-zones')
  await click('Continuer')
  await click('Continuer')
  await shot('04-machines')
  await click('Terminer')
  await page.getByText('Créer ma séance du jour').waitFor()
  await shot('05-accueil')
  assert(await page.getByText('Camille').isVisible(), 'prénom affiché')
  ok('Questionnaire complété, accueil personnalisé')

  // —— Génération
  await click('Créer ma séance du jour')
  await page.getByText('Combien de temps').waitFor()
  await page.getByRole('button', { name: /^30/ }).click()
  await page.getByRole('tab', { name: 'Dos' }).click()
  await page.locator('path[data-zone="ischios"]').first().click()
  await shot('06-createur')
  await page.getByRole('button', { name: /Générer ma séance/ }).click()
  await page.getByText('Démarrer ma séance').waitFor()
  await shot('07-apercu')
  const cards = await page.locator('button[aria-label^="Voir la fiche"]').count()
  assert(cards >= 5, 'au moins 5 exercices générés (' + cards + ')')
  ok(`Séance générée (${cards} exercices)`)

  // —— Modifications de la séance
  await page.getByRole('button', { name: 'Descendre' }).first().click()
  const before = await page.locator('button[aria-label^="Voir la fiche"]').count()
  await page.getByRole('button', { name: 'Supprimer' }).last().click()
  await page.waitForFunction((b) => document.querySelectorAll('button[aria-label^="Voir la fiche"]').length === b - 1, before, { timeout: 5000 }).catch(() => {})
  const after = await page.locator('button[aria-label^="Voir la fiche"]').count()
  assert(after === before - 1, 'suppression d’un exercice')
  await page.getByRole('button', { name: 'Remplacer' }).nth(2).click()
  await page.getByText('Exercices équivalents disponibles').waitFor()
  await page.locator('[role="dialog"] [role="button"]').first().click()
  await page.getByRole('button', { name: 'Enregistrer en favori' }).click()
  await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  await page.getByText('favoris').first().waitFor()
  ok('Réorganisation, suppression, remplacement, ajout aux favoris')

  // —— Séance en direct
  await click('Démarrer ma séance')
  await page.getByText('Consignes d’exécution').waitFor()
  await shot('08-seance-echauffement')
  // aller au premier exercice principal (avec charge)
  for (let i = 0; i < 6; i++) {
    if (await page.locator('input[aria-label="Charge série 1"]').count()) break
    await page.getByRole('button', { name: /Exercice suivant/ }).click()
  }
  assert(await page.locator('input[aria-label="Charge série 1"]').count(), 'exercice avec charge atteint')
  await page.locator('input[aria-label="Charge série 1"]').fill('20')
  await page.locator('input[aria-label="Répétitions série 1"]').fill('12')
  await shot('09-seance-serie')
  await page.getByRole('button', { name: 'Valider la série 1' }).click()
  await page.getByRole('timer').waitFor()
  await shot('10-recuperation')
  ok('Série validée → chronomètre de récupération affiché')
  await page.getByRole('button', { name: '+15 s' }).click()
  await page.getByRole('button', { name: 'Passer la récupération' }).click()
  await page.waitForTimeout(300)

  // persistance : rechargement « accidentel »
  await page.reload()
  await page.getByText('Consignes d’exécution').waitFor()
  assert(await page.getByRole('button', { name: 'Annuler la validation de la série 1' }).count(), 'série 1 toujours validée après rechargement')
  ok('Séance en cours restaurée après fermeture/rechargement')

  // série 2 puis feedback
  await page.locator('input[aria-label="Répétitions série 2"]').fill('10')
  await page.getByRole('button', { name: 'Valider la série 2' }).click()
  await page.waitForTimeout(400)
  if (await page.getByRole('button', { name: 'Passer la récupération' }).count()) await page.getByRole('button', { name: 'Passer la récupération' }).click()
  const n = await page.locator('button[aria-label^="Valider la série"]').count()
  for (let i = 0; i < n; i++) {
    await page.locator('button[aria-label^="Valider la série"]').first().click()
    await page.waitForTimeout(400)
    if (await page.getByRole('button', { name: 'Passer la récupération' }).count()) await page.getByRole('button', { name: 'Passer la récupération' }).click()
  }
  await page.getByRole('button', { name: /Adapté/ }).click()
  await shot('11-ressenti')
  ok('Ressenti de l’exercice enregistré')

  // Machine occupée
  await page.getByRole('button', { name: /Occupée/ }).click()
  await page.getByText('Voici des exercices équivalents').waitFor()
  await shot('12-machine-occupee')
  await page.keyboard.press('Escape')

  // Pause / reprise
  await page.getByRole('button', { name: 'Pause' }).click()
  await page.getByText('Séance en pause').waitFor()
  await page.getByRole('button', { name: 'Reprendre' }).last().click()
  ok('Machine occupée, pause et reprise')

  // Terminer
  await page.getByRole('button', { name: 'Menu de la séance' }).click()
  await page.getByRole('button', { name: 'Terminer et enregistrer' }).click()
  await page.getByRole('button', { name: 'Terminer', exact: true }).click()
  await page.getByText('Bravo, séance terminée').waitFor()
  await page.getByRole('button', { name: /Très bien/ }).click()
  await page.getByPlaceholder('Comment s’est passée').fill('Super séance, je me sens bien.')
  await shot('13-bilan')
  await click('Enregistrer mon bilan')
  await page.getByText('Dernières activités').waitFor()
  await shot('14-accueil-apres')
  ok('Bilan de fin de séance enregistré')

  // Historique / graphiques
  await page.getByRole('link', { name: 'Progression' }).click()
  await page.getByText('Super séance').count()
  assert(await page.locator('main').getByText(/Séance|Fessiers|Abdominaux|Ischio/).count(), 'séance dans l’historique')
  await page.getByRole('tab', { name: 'Graphiques' }).click()
  await page.waitForTimeout(600)
  await shot('15-graphiques')
  await page.getByRole('tab', { name: 'Calendrier' }).click()
  await shot('16-calendrier')
  ok('Historique, graphiques et calendrier')

  // Persistance après fermeture complète du navigateur (même contexte de stockage)
  const state = await ctx.storageState()
  await page.close()
  const page2 = await ctx.newPage()
  await page2.goto(URL + '#/progression')
  await page2.getByText('Historique').first().waitFor()
  assert((await page2.locator('main button').filter({ hasText: 'séries' }).count()) >= 1, 'historique toujours présent')
  ok('Données persistantes après fermeture de l’onglet')
  void state

  // Bibliothèque
  await page2.getByRole('link', { name: 'Exercices' }).click()
  await page2.getByPlaceholder('Rechercher').fill('presse')
  await page2.waitForTimeout(200)
  const res = await page2.locator('main [role="button"]').count()
  assert(res >= 3, 'recherche presse')
  await page2.locator('main [role="button"]').first().click()
  await page2.getByText('Le mouvement, étape par étape').waitFor()
  await page2.screenshot({ path: SHOTS + '17-fiche-exercice.png', fullPage: false })
  ok(`Bibliothèque : recherche (${res} résultats) et fiche détaillée`)

  // Export / import
  await page2.goto(URL + '#/profil/donnees')
  const [dl] = await Promise.all([page2.waitForEvent('download'), page2.getByRole('button', { name: /Exporter une sauvegarde/ }).click()])
  const file = SHOTS + 'sauvegarde-test.json'
  await dl.saveAs(file)
  const json = JSON.parse(fs.readFileSync(file, 'utf8'))
  assert(json.data.sessions.length === 1, 'export JSON contient la séance')
  const [dl2] = await Promise.all([page2.waitForEvent('download'), page2.getByRole('button', { name: /CSV/ }).click()])
  const csvFile = SHOTS + 'historique-test.csv'
  await dl2.saveAs(csvFile)
  assert(fs.readFileSync(csvFile, 'utf8').includes('Charge (kg)'), 'export CSV')
  ok('Export JSON et CSV')

  await page2.getByRole('button', { name: 'Supprimer toutes mes données' }).click()
  await page2.getByRole('button', { name: 'Continuer' }).click()
  await page2.getByRole('button', { name: 'Tout supprimer' }).click()
  await page2.getByText('Personnaliser mon expérience').waitFor({ timeout: 10000 })
  ok('Suppression de toutes les données')
  await page2.getByRole('button', { name: 'Passer et découvrir' }).click()
  await page2.getByText('Créer ma séance du jour').waitFor()
  await page2.goto(URL + '#/profil/donnees')
  await page2.locator('input[type=file]').setInputFiles(file)
  await page2.getByRole('button', { name: 'Importer', exact: true }).click()
  await page2.getByText('Import réussi').waitFor()
  await page2.goto(URL + '#/')
  await page2.getByText('Camille').first().waitFor()
  ok('Import de la sauvegarde : données restaurées')

  // Hors connexion
  await page2.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 15000 }).catch(() => {})
  await page2.reload()
  await page2.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 15000 })
  await ctx.setOffline(true)
  await page2.reload()
  await page2.getByText('Créer ma séance du jour').waitFor()
  await page2.goto(URL + '#/exercices/hip_thrust_machine')
  await page2.getByText('Position de départ').waitFor()
  await ctx.setOffline(false)
  ok('Fonctionnement hors connexion (service worker)')

  // Planning
  await page2.goto(URL + '#/planning')
  await page2.getByRole('button', { name: /4 semaines/ }).click()
  await page2.getByText('Semaine du').first().waitFor()
  await page2.screenshot({ path: SHOTS + '18-planning.png' })
  ok('Programme progressif de 4 semaines généré')

  // Outils
  await page2.goto(URL + '#/outils')
  await page2.getByRole('button', { name: '30 s' }).click()
  await page2.getByRole('button', { name: 'Démarrer' }).click()
  await page2.waitForTimeout(1300)
  const txt = await page2.locator('main').innerText()
  assert(/0:2[89]/.test(txt), 'minuteur décompte')
  ok('Minuteur indépendant')

  // Mode sombre
  await page2.goto(URL + '#/profil')
  await page2.getByRole('tab', { name: 'Sombre' }).click()
  await page2.goto(URL + '#/')
  await page2.waitForTimeout(300)
  await page2.screenshot({ path: SHOTS + '19-accueil-sombre.png' })
  ok('Mode sombre')
} catch (e) {
  await page.screenshot({ path: SHOTS + 'erreur.png' }).catch(() => {})
  console.error(e)
  process.exitCode = 1
} finally {
  const relevant = errors.filter((e) => !/favicon|ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e))
  if (relevant.length) {
    console.log('\nErreurs JavaScript détectées :')
    relevant.forEach((e) => console.log(' - ' + e))
    process.exitCode = 1
  } else console.log('\nAucune erreur JavaScript.')
  await browser.close()
}

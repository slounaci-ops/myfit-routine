/**
 * Test de bout en bout de MyFit Nutrition (émulation iPhone).
 * Prérequis : `npm run build && npm run preview` (port 4173).
 * Les réponses d'Open Food Facts sont simulées pour un test reproductible.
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
const ROOT = process.env.APP_URL ?? 'http://localhost:4173/'
const URL = ROOT + 'nutrition/'
const SHOTS = new globalThis.URL('./screenshots/nutrition/', import.meta.url).pathname
fs.mkdirSync(SHOTS, { recursive: true })

const PRODUCTS = {
  '3000000000017': { product_name_fr: 'Bonbons gélifiés', brands: 'Marque A', nutriments: { 'energy-kcal_100g': 340, proteins_100g: 6, carbohydrates_100g: 77, fat_100g: 0.5, fiber_100g: 0 }, ingredients_text_fr: 'Sirop de glucose, sucre, gélatine de porc, arômes' },
  '3000000000024': { product_name_fr: 'Biscuits épices', brands: 'Marque B', nutriments: { 'energy-kcal_100g': 470, proteins_100g: 6, carbohydrates_100g: 70, fat_100g: 18, fiber_100g: 2 }, ingredients_text_fr: 'Farine de blé, sucre, beurre, cannelle 1,5 %', allergens_tags: ['en:gluten', 'en:milk'] },
  '3000000000031': { product_name_fr: 'Galettes de sarrasin', brands: 'Marque C', nutriments: { 'energy-kcal_100g': 380, proteins_100g: 12, carbohydrates_100g: 72, fat_100g: 3, fiber_100g: 6 }, ingredients_text_fr: 'Sarrasin, sel', labels_tags: ['en:organic'], serving_quantity: 10 },
}

const errors = []
let step = 0
const ok = (m) => console.log(`✔ ${++step}. ${m}`)
const assert = (c, m) => {
  if (!c) throw new Error('ÉCHEC : ' + m)
}

const browser = await chromium.launch()
const ctx = await browser.newContext({ ...devices['iPhone 13'], acceptDownloads: true })
await ctx.route(/world\.openfoodfacts\.org\/api\/v2\/product\/(\d+)/, (route) => {
  const code = route.request().url().match(/product\/(\d+)/)[1]
  const p = PRODUCTS[code]
  route.fulfill({ status: p ? 200 : 404, contentType: 'application/json', body: JSON.stringify(p ? { status: 1, product: p } : { status: 0 }) })
})
const page = await ctx.newPage()
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
page.on('console', (m) => m.type() === 'error' && errors.push('console: ' + m.text()))
const shot = (n) => page.screenshot({ path: SHOTS + n + '.png' })
const btn = (name, exact = false) => page.getByRole('button', { name, exact }).first()

try {
  // MyFit Routine reste accessible et son service worker n'intercepte pas /nutrition/
  await page.goto(ROOT)
  await page.getByText('Personnaliser mon expérience').waitFor()
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 15000 }).catch(() => {})
  await page.reload()
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 15000 })
  ok('MyFit Routine toujours opérationnelle (service worker actif)')

  await page.goto(URL)
  // le service worker de Nutrition prend le relais de celui de MyFit (un seul rechargement)
  await page.waitForFunction(() => navigator.serviceWorker?.controller?.scriptURL.includes('/nutrition/'), null, { timeout: 15000 })
  await page.waitForLoadState('load')
  await page.waitForTimeout(800)
  await page.getByText('MyFit Nutrition').first().waitFor()
  await shot('01-bienvenue')
  ok('Nutrition s’ouvre bien sous /nutrition/ (pas interceptée par MyFit)')

  await btn('Commencer').click()
  await page.getByPlaceholder('Votre prénom').fill('Camille')
  await page.getByRole('tab', { name: 'Féminin' }).click()
  const nums = page.locator('main input[inputmode], div input[inputmode]')
  await nums.nth(0).fill('30')
  await nums.nth(1).fill('165')
  await nums.nth(2).fill('62')
  await btn('Continuer').click()
  await page.getByRole('tab', { name: 'Perte douce' }).click()
  await shot('02-objectif')
  await btn('Continuer').click()
  assert(await page.getByText('🚫 cannelle').isVisible(), 'cannelle bannie par défaut')
  assert(await page.getByText('🚫 coriandre').isVisible(), 'coriandre bannie par défaut')
  await shot('03-alimentation')
  await btn('Continuer').click()
  await page.getByText('Vos repères du jour').waitFor()
  await shot('04-reperes')
  await btn('C’est parti').click()
  await page.getByText('Bon').first().waitFor()
  ok('Questionnaire : profil, perte douce, cannelle & coriandre bannies')

  // Ajout d'aliments
  await page.getByRole('button', { name: 'Ajouter au petit-déjeuner' }).click()
  await page.getByLabel('Rechercher un aliment').fill('flocons')
  await page.getByRole('button', { name: /Flocons d’avoine/ }).click()
  await page.getByRole('button', { name: /4 c. à soupe/ }).click()
  await page.getByRole('button', { name: /^Ajouter 40 g/ }).click()
  await page.getByLabel('Rechercher un aliment').fill('yaourt nature')
  await page.getByRole('button', { name: /Yaourt nature/ }).click()
  await page.getByText('Produit laitier.').waitFor()
  await page.getByRole('button', { name: /^Ajouter 125 g/ }).click()
  await page.getByLabel('Rechercher un aliment').fill('cannelle')
  await page.getByText(/masqué\(s\) car ils contiennent un ingrédient que vous avez banni/).waitFor()
  assert((await page.getByRole('button', { name: /^Cannelle/ }).count()) === 0, 'cannelle masquée')
  await page.getByLabel('Rechercher un aliment').fill('curry')
  assert((await page.getByRole('button', { name: /Curry en poudre/ }).count()) === 0, 'curry masqué (contient coriandre/cannelle)')
  ok('Ajout d’aliments, alerte laitière, cannelle et curry masqués')

  await page.getByRole('button', { name: 'Déjeuner', exact: true }).click()
  await page.getByLabel('Rechercher un aliment').fill('couscous')
  await page.getByRole('button', { name: /Couscous au poulet/ }).click()
  await shot('05-ajout')
  ok('Ajout d’une recette au déjeuner')

  // Scan
  await page.getByRole('tab', { name: /Scanner/ }).click()
  await page.getByLabel('Code-barres').fill('3000000000017')
  await page.getByRole('button', { name: 'OK' }).click()
  await page.getByText('Non halal').waitFor()
  assert(await page.getByText('Gélatine de porc', { exact: true }).isVisible(), 'gélatine de porc détectée')
  await shot('06-scan-non-halal')
  await btn('Scanner un autre').click()
  await page.getByLabel('Code-barres').fill('3000000000024')
  await page.getByRole('button', { name: 'OK' }).click()
  await page.getByText(/Contient cannelle/).waitFor()
  await shot('07-scan-cannelle')
  await btn('Scanner un autre').click()
  await page.getByLabel('Code-barres').fill('3000000000031')
  await page.getByRole('button', { name: 'OK' }).click()
  await page.getByText('Aucun ingrédient interdit détecté').waitFor()
  await btn('Ajouter au journal').click()
  await page.getByRole('button', { name: /^Ajouter 10 g/ }).click()
  await btn('Scanner un autre').click()
  await page.getByLabel('Code-barres').fill('3999999999999')
  await page.getByRole('button', { name: 'OK' }).click()
  await page.getByText(/introuvable/).waitFor()
  ok('Scan : porc détecté, cannelle détectée, produit sain ajouté, produit inconnu')

  // Création manuelle
  await btn('Le créer à partir de l’étiquette').click()
  await page.getByPlaceholder('Ex. Galettes de sarrasin').fill('Msemen maison')
  await page.getByLabel('Calories pour 100 g').fill('320')
  await btn('Enregistrer et ajouter').click()
  await page.getByRole('button', { name: /^Ajouter 100 g/ }).click()
  ok('Création d’un aliment personnel')

  await btn('Terminé').click()
  await page.getByText('Flocons d’avoine').waitFor()
  assert(await page.getByText('Couscous au poulet & légumes').isVisible(), 'recette dans le journal')
  await page.getByRole('button', { name: 'Ajouter un verre d’eau' }).click()
  await page.getByRole('button', { name: 'Ajouter un verre d’eau' }).click()
  await page.getByRole('switch').first().click()
  await page.getByText('+150 kcal ajoutées').waitFor()
  await page.waitForTimeout(300)
  await shot('08-aujourdhui')
  ok('Journal du jour, eau et jour de sport')

  // Modifier une entrée
  await page.getByRole('button', { name: /Flocons d’avoine/ }).click()
  await page.getByPlaceholder('40').fill('60')
  await btn('Enregistrer').click()
  await page.getByText('60 g ·').waitFor()
  ok('Modification de quantité')

  // Persistance
  await page.reload()
  await page.getByText('Flocons d’avoine').waitFor()
  ok('Données conservées après rechargement')

  // Menus
  await page.getByRole('link', { name: 'Menus' }).click()
  await btn('Proposer un menu').click()
  await page.getByText('Total du menu').waitFor()
  const mealsCount = await page.getByRole('button', { name: 'J’ai mangé ça' }).count()
  assert(mealsCount === 4, '4 repas proposés (' + mealsCount + ')')
  const txt = await page.locator('main').innerText()
  assert(!/cannelle|coriandre|ras el|curry/i.test(txt.slice(txt.indexOf('Total du menu'))), 'aucun ingrédient banni dans le menu')
  await shot('09-menu-jour')
  await page.getByRole('button', { name: /Changer le dîner/ }).click()
  await page.getByRole('button', { name: 'J’ai mangé ça' }).first().click()
  await page.getByText('Noté dans mon journal ✓').waitFor()
  await page.locator('main button.font-display').first().click()
  await page.getByText('Préparation').waitFor()
  await shot('10-recette')
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: 'Semaine' }).click()
  await btn('Générer la semaine').click()
  await btn('Générer', true).click()
  await page.getByText('Menus de la semaine prêts').waitFor()
  await shot('11-semaine')
  await btn('Courses').click()
  await page.getByText('Liste de courses').first().waitFor()
  await page.locator('main [aria-pressed]').first().click()
  await shot('12-courses')
  ok('Menus du jour, changement de plat, recette, semaine, liste de courses')

  // Produits laitiers : mode « éviter » → aucun laitier dans les menus
  await page.getByRole('link', { name: 'Profil' }).click()
  await page.getByRole('tab', { name: 'À éviter' }).click()
  await page.waitForTimeout(800)
  await page.getByRole('link', { name: 'Menus' }).click()
  await page.getByRole('tab', { name: 'Semaine' }).click()
  await page.waitForTimeout(2600)
  await btn('Régénérer la semaine').click()
  await page.getByText('Les menus des 7 prochains jours seront remplacés.').waitFor()
  await btn('Générer', true).click()
  await page.getByText('Menus de la semaine prêts').waitFor()
  const weekText = await page.locator('main').innerText()
  assert(!/Skyr|Fromage blanc|mozzarella/i.test(weekText), 'pas de laitiers en mode éviter')
  ok('Mode « produits laitiers à éviter » respecté par les menus')

  // Progrès
  await page.getByRole('link', { name: 'Progrès' }).click()
  await page.getByText('Énergie par jour').waitFor()
  await page.waitForTimeout(500)
  await shot('13-progres')
  ok('Progrès alimentés par les vraies données')

  // Export
  await page.getByRole('link', { name: 'Profil' }).click()
  const [dl] = await Promise.all([page.waitForEvent('download'), btn('Exporter une sauvegarde').click()])
  const file = SHOTS + 'sauvegarde.json'
  await dl.saveAs(file)
  const json = JSON.parse(fs.readFileSync(file, 'utf8'))
  assert(json.data.entries.length >= 5, 'export contient le journal')
  await shot('14-profil')
  ok('Export de la sauvegarde')

  // Hors connexion
  await page.waitForFunction(() => navigator.serviceWorker?.controller?.scriptURL.includes('/nutrition/'), null, { timeout: 15000 }).catch(() => {})
  await page.reload()
  await page.waitForFunction(() => navigator.serviceWorker?.controller?.scriptURL.includes('/nutrition/'), null, { timeout: 15000 })
  await ctx.setOffline(true)
  await page.goto(URL + '#/')
  await page.getByText('Flocons d’avoine').waitFor()
  await page.goto(ROOT + '#/exercices')
  await page.getByText(/Personnaliser mon expérience|exercices adaptés/).first().waitFor()
  await ctx.setOffline(false)
  ok('Les deux applications fonctionnent hors connexion')

  // Mode sombre
  await page.goto(URL + '#/profil')
  await page.getByRole('tab', { name: 'Sombre' }).click()
  await page.goto(URL + '#/')
  await page.waitForTimeout(400)
  await shot('15-sombre')
  ok('Mode sombre')
} catch (e) {
  await page.screenshot({ path: SHOTS + 'erreur.png' }).catch(() => {})
  console.error(e)
  process.exitCode = 1
} finally {
  const relevant = errors.filter((e) => !/favicon|ERR_INTERNET_DISCONNECTED|Failed to load resource|404/.test(e))
  if (relevant.length) {
    console.log('\nErreurs JavaScript :')
    relevant.forEach((e) => console.log(' - ' + e))
    process.exitCode = 1
  } else console.log('\nAucune erreur JavaScript.')
  await browser.close()
}

// Scénarios d'acceptation joués dans un vrai navigateur, sur une base neuve. Prérequis : npm run build.
// Variables facultatives : E2E_DATABASE_URL (base PostgreSQL vide), CHROMIUM (chemin du navigateur), E2E_PORT, E2E_DOSSIER (dossier de sortie, vidé au départ).
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'
import JSZip from 'jszip'
import { calls, start } from './faux-services.mjs'
let playwright
try { playwright = createRequire(import.meta.url)('playwright') } catch { console.error('Installez Playwright pour lancer ce test : npm i -D playwright && npx playwright install chromium'); process.exit(2) }
const OUT = path.resolve(process.env.E2E_DOSSIER || 'tests/e2e/sorties'), PORT = Number(process.env.E2E_PORT || 3210), MOCK = PORT + 1, URL_ = `http://localhost:${PORT}`
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true })
if (await fetch(`${URL_}/connexion`).then(() => true, () => false)) { console.error(`Le port ${PORT} est déjà utilisé : arrêtez ce serveur ou choisissez E2E_PORT.`); process.exit(2) }
const srv = await start(MOCK); let app, failed = 0
process.on('exit', () => app?.kill('SIGTERM'))
const results = []
const check = (c, m) => { if (!c) throw new Error(m) }
async function step(name, fn) { const t = Date.now(); try { await fn(); results.push(`OK     ${name}`); console.log(`OK     ${name} (${Date.now() - t} ms)`) } catch (e) { failed++; console.log(`ÉCHEC  ${name}\n       ${String(e.message).split('\n').slice(0, 6).join('\n       ')}`); await page?.screenshot({ path: `${OUT}/echec-${failed}.png` }).catch(() => {}) } }
async function boot(env) {
  const log = fs.openSync(`${OUT}/serveur.log`, 'a')
  app = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { env: { ...process.env, DATABASE_URL: process.env.E2E_DATABASE_URL ?? '', PGLITE_DIR: `${OUT}/pg`, ANTHROPIC_API_KEY: '', TAVILY_API_KEY: '', SETUP_TOKEN: '', REGISTRY_URL: `http://127.0.0.1:${MOCK}/registre`, ...env }, stdio: ['ignore', log, log] })
  for (let i = 0; i < 120; i++) { if (await fetch(`${URL_}/connexion`).then((r) => r.ok, () => false)) return; await new Promise((r) => setTimeout(r, 250)) }
  throw new Error('Le serveur ne démarre pas.')
}
const halt = () => new Promise((r) => { app.once('exit', r); app.kill('SIGTERM') })
await boot({})
const browser = await playwright.chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {})
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, locale: 'fr-FR' })
let page = await ctx.newPage(); page.setDefaultTimeout(12000)
const consoleErrors = [], external = []
const watch = (p) => { p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`${p.url()} ${m.text()}`) }); p.on('pageerror', (e) => consoleErrors.push(`${p.url()} ${e.message}`)); p.on('request', (r) => { if (!r.url().startsWith(URL_) && !/^(data|blob):/.test(r.url())) external.push(r.url()) }) }
watch(page)
const go = async (u) => { await page.goto(URL_ + u); await page.locator('h1').first().waitFor() }
const api = (u, method = 'GET', data) => page.evaluate(async ([u, method, data]) => { const r = await fetch(u, { method, headers: data ? { 'Content-Type': 'application/json' } : {}, body: data ? JSON.stringify(data) : undefined }); return { status: r.status, body: await r.json().catch(() => null) } }, [u, method, data])
const btn = (n, o = {}) => page.getByRole('button', { name: n, ...o })
const save = async (d, name) => { const f = `${OUT}/${name}`; await (await d).saveAs(f); return fs.readFileSync(f) }
const PASS = 'mot-de-passe-de-test', NAME = 'Dojo Équipement Test'
let pid, docId, mailId

await step('Première connexion et préchargement', async () => {
  await page.goto(URL_); await page.getByLabel('Prénom et nom').fill('Alex Organisateur'); await page.getByLabel('Adresse email').fill('alex@exemple.test'); await page.getByLabel('Mot de passe').fill(PASS); await btn('Créer le compte').click()
  await page.waitForURL(`${URL_}/`); await page.locator('h1').first().waitFor()
  const ps = (await api('/api/data/partners')).body; check(ps.length === 76, `${ps.length} fiches`); check(ps.every((p) => p.status === 'a_rechercher' && !p.email && !p.phone), 'des coordonnées sont préremplies')
})
await step('Le mode démonstration est annoncé', async () => check(await page.getByText(/mode démonstration/i).first().isVisible(), 'bandeau absent'))
await step('1. Ajouter une nouvelle entreprise', async () => {
  await go('/partenaires'); await btn(/ajouter/i).first().click(); await page.getByRole('dialog').getByLabel(/nom de l.entreprise/i).first().fill(NAME); await page.getByRole('dialog').getByRole('button', { name: /enregistrer|créer|ajouter/i }).last().click()
  await page.waitForFunction(async (n) => (await (await fetch('/api/data/partners')).json()).some((p) => p.name === n), NAME)
  pid = (await api('/api/data/partners')).body.find((p) => p.name === NAME).id
  check((await api('/api/data/partners', 'POST', { name: 'Dojo Equipement Test SARL' })).status === 409, 'doublon non signalé')
})
await step('2 et 16. Sans clé d’IA, rien n’est inventé', async () => {
  await go(`/partenaires/${pid}`); await btn('Rechercher et compléter automatiquement').click(); const d = page.getByRole('dialog'); await d.getByText('Aucune information publique n’a été trouvée.').waitFor()
  check(await d.getByText('Non trouvée').first().isVisible(), 'mention « Non trouvée » absente'); await d.getByRole('button', { name: 'Ne rien enregistrer' }).click()
  const p = (await api(`/api/partners/${pid}`)).body.partner; check(!p.email && !p.phone && !p.address, 'une coordonnée a été ajoutée')
})
await step('Homonymes : choix de la bonne entreprise', async () => {
  await go('/recherche?noms=Entreprise%20Essai'); await btn('Rechercher et compléter automatiquement').click(); await page.getByText('Quelle entreprise recherchez-vous ?').waitFor(); await btn('Choisir').first().click()
  await page.getByText('1 RUE DU TEST').first().waitFor(); await btn('Créer la fiche avec la sélection').click()
  await page.waitForFunction(async () => (await (await fetch('/api/data/partners')).json()).some((p) => p.siren === '900000001' && /TEST/i.test(p.address)))
})
await step('4. Modifier les coordonnées manuellement', async () => {
  await go(`/partenaires/${pid}`); await btn('Modifier', { exact: true }).click(); const d = page.getByRole('dialog'); await d.getByLabel('Téléphone', { exact: false }).first().fill('03 20 00 00 01'); await d.getByLabel('Ville').fill('Roubaix'); await d.getByRole('button', { name: 'Enregistrer' }).click(); await d.waitFor({ state: 'detached' })
  await page.getByText('Renseignée manuellement').first().waitFor(); const p = (await api(`/api/partners/${pid}`)).body.partner; check(p.city === 'Roubaix' && p.meta.city.status === 'manuel', 'modification absente')
})
await step('5. Générer un dossier personnalisé', async () => {
  await btn('Générer un dossier de sponsoring personnalisé').click(); await page.getByRole('link', { name: 'Prévisualiser' }).click(); await page.waitForURL(/documents\//); docId = page.url().split('/').pop()
  const d = (await api(`/api/documents/${docId}`)).body.document; check(d.sections.length === 12, `${d.sections.length} sections`); check(JSON.stringify(d.sections).includes(NAME), 'entreprise absente')
  await btn('Enregistrer', { exact: true }).waitFor()
})
await step('Modifier puis régénérer une section', async () => {
  const a = page.getByLabel(/^Contenu : /).nth(2); await a.fill(`${await a.inputValue()}\n\nAjout manuel vérifié.`); await btn('Enregistrer', { exact: true }).click(); await page.getByText(/^Version 2/).waitFor()
  const before = (await api(`/api/documents/${docId}`)).body.document.sections; await btn('Régénérer cette section').nth(2).click(); await btn('Régénérer', { exact: true }).click(); await page.getByText(/^Version 3/).waitFor()
  const after = (await api(`/api/documents/${docId}`)).body.document.sections; check(after.filter((s, i) => s.content !== before[i].content).length === 1, 'plusieurs sections ont changé')
})
await step('6. Exporter en PDF, Word, HTML et texte', async () => {
  const dl = async (l, f) => { const w = page.waitForEvent('download'); w.catch(() => {}); await btn(l, { exact: true }).click(); return save(w, f) }
  const pdf = await dl('PDF', 'dossier.pdf'); check(pdf.subarray(0, 5).toString() === '%PDF-', 'PDF invalide'); const n = (pdf.toString('latin1').match(/\/Type \/Page\b(?!s)/g) ?? []).length; check(n >= 8 && n <= 12, `${n} pages`)
  const w = await JSZip.loadAsync(await dl('Word', 'dossier.docx')); check((await w.file('word/document.xml').async('string')).includes('Dojo'), 'Word invalide')
  check((await dl('HTML', 'dossier.html')).toString().includes('Dojo'), 'HTML invalide'); check((await dl('Texte', 'dossier.txt')).toString().includes('Dojo'), 'texte invalide')
})
await step('7 et 8. Générer un mail et le retrouver dans la fiche', async () => {
  await go(`/partenaires/${pid}`); await btn('Rédiger un mail ou un courrier').click(); await btn('Rédiger', { exact: true }).click(); await page.waitForURL(/documents\//); mailId = page.url().split('/').pop(); await page.getByLabel('Objet du mail').fill('Objet relu'); await btn('Enregistrer', { exact: true }).click(); await page.getByText(/^Version 2/).waitFor()
  const f = (await api(`/api/partners/${pid}`)).body; check(f.documents.some((d) => d.id === mailId), 'mail absent de la fiche'); check(!f.documents.find((d) => d.id === mailId).sentAt, 'mail marqué envoyé tout seul')
})
await step('17. Aucun envoi sans autorisation', async () => {
  await btn('Ouvrir dans la messagerie').click(); const h = await page.getByRole('link', { name: 'Messagerie par défaut' }).getAttribute('href'); check(h.startsWith('mailto:') && h.includes('subject=Objet%20relu'), 'lien incorrect'); await page.keyboard.press('Escape')
  await btn('Marquer comme envoyé').click(); await page.getByRole('dialog').getByRole('button', { name: 'Annuler' }).click(); check(!(await api(`/api/documents/${mailId}`)).body.document.sentAt, 'annulation ignorée')
  await btn('Marquer comme envoyé').click(); await page.getByRole('dialog').getByRole('button', { name: 'Marquer comme envoyé' }).click(); await page.getByText(/Envoi consigné/).waitFor()
  const rel = (await api('/api/agenda')).body.filter((i) => i.type === 'relance' && i.partnerId === pid); check(rel.length === 3, `${rel.length} relances`)
  const src = fs.readdirSync('src', { recursive: true }).filter((f) => /\.tsx?$/.test(f)).map((f) => fs.readFileSync(`src/${f}`, 'utf8')).join(''); check(!/nodemailer|sendgrid|resend|smtp/i.test(src), 'un module d’envoi existe')
})
await step('9 et 10. Cocher une tâche puis recharger', async () => {
  await go(`/partenaires/${pid}`); await page.getByRole('tab', { name: 'Checklist' }).click(); const c = page.getByRole('checkbox', { name: 'Rendez-vous réalisé' }); await c.check(); await page.waitForFunction(async (id) => (await (await fetch(`/api/partners/${id}`)).json()).tasks.find((t) => t.stepKey === 'rdv').status === 'terminee', pid)
  await page.reload(); await page.getByRole('tab', { name: 'Checklist' }).click(); await page.getByRole('checkbox', { name: 'Rendez-vous réalisé' }).waitFor(); check(await page.getByRole('checkbox', { name: 'Rendez-vous réalisé' }).isChecked(), 'case perdue')
  await go('/checklist'); await page.locator('summary').first().click(); await page.locator('details[open] input[type=checkbox]').first().check(); await page.waitForFunction(async () => (await (await fetch('/api/data/tasks?partnerId=aucun')).json()).some((t) => t.status === 'terminee'))
})
await step('11. Déplacer un prospect dans le pipeline', async () => {
  await go('/pipeline'); await page.getByLabel('Filtrer par nom').fill('Venum'); const h = btn('Déplacer Venum'); await h.waitFor(); const a = await h.boundingBox(), b = await page.locator('[data-colonne=coordonnees]').boundingBox()
  await page.mouse.move(a.x + 10, a.y + 10); await page.mouse.down(); await page.mouse.move(a.x + 40, a.y + 20, { steps: 4 }); await page.mouse.move(b.x + 100, b.y + 90, { steps: 12 }); await page.mouse.up()
  await page.locator('[data-colonne=coordonnees] [data-carte=Venum]').waitFor(); await page.waitForFunction(async () => (await (await fetch('/api/data/partners')).json()).find((p) => p.name === 'Venum').status === 'coordonnees')
  await page.getByLabel('Statut de Venum').selectOption('a_contacter'); await page.waitForFunction(async () => (await (await fetch('/api/data/partners')).json()).find((p) => p.name === 'Venum').status === 'a_contacter')
})
const contrib = async (nature, label, amount) => {
  await btn('Ajouter une contribution').click(); const d = page.getByRole('dialog'); if (nature) await d.getByLabel('Type').selectOption('nature'); await d.getByLabel('Description').fill(label); await d.getByLabel(nature ? 'Valeur confirmée (€)' : 'Montant confirmé (€)').fill(String(amount))
  if (nature) await d.getByLabel('Poste de dépense réduit').selectOption({ label: nature }); await d.getByRole('button', { name: 'Enregistrer' }).click(); await d.waitFor({ state: 'detached' })
}
await step('12, 13 et 14. Sponsoring, nature et recalcul du budget', async () => {
  const f0 = (await api('/api/finance')).body.weekend; check(f0.budget === 42896, `budget ${f0.budget}`)
  const hotel = f0.lines.find((l) => /h[ôo]tel/i.test(l.label)); await go(`/partenaires/${pid}`); await page.getByRole('tab', { name: /Contributions/ }).click(); await contrib(null, 'Offre Silver', 3000); await contrib(hotel.label, 'Nuitées offertes', 500)
  const f = (await api('/api/finance')).body.weekend; check(f.cashConfirmed === 3000 && f.inKindConfirmed === 500, 'montants absents'); check(f.budget === 42896 && f.netBudget === 42396, 'dépenses mal calculées'); check(f.toFinance === f0.toFinance - 3500, `reste ${f.toFinance}`)
  await go('/budget'); await page.getByRole('tab', { name: 'Comparatif des formules' }).click(); const t = (k) => page.locator(`[data-total=${k}]`).innerText().then((x) => Number(x.replace(/\D/g, ''))); await page.locator('[data-total=weekend]').waitFor(); check((await t('weekend')) === 42896 && (await t('weekend-net')) === 42396 && (await t('samedi')) === 34422, 'tableau incohérent')
})
await step('Simulateur et dépenses', async () => {
  await page.getByRole('tab', { name: 'Simulateur' }).click(); const v = () => page.locator('[data-sim=resultat]').innerText(), a = await v(); await page.getByLabel('Participants par session').fill('400'); check((await v()) !== a, 'pas de recalcul'); await page.getByLabel('Nom du scénario').fill('Complet'); await btn('Enregistrer', { exact: true }).click(); await btn('Complet', { exact: true }).waitFor()
  await page.getByRole('tab', { name: 'Dépenses' }).click(); await btn('Ajouter une dépense').click(); const d = page.getByRole('dialog'); await d.getByLabel('Dépense', { exact: true }).fill('Acompte salle'); await d.getByLabel('Montant (€)').fill('150,50'); await d.getByRole('button', { name: 'Enregistrer' }).click(); await d.waitFor({ state: 'detached' }); check((await api('/api/finance')).body.weekend.committed === 150.5, 'dépense absente')
})
await step('15. Générer plusieurs dossiers et les télécharger en ZIP', async () => {
  await go('/generateur'); for (const n of ['Air France', 'Decathlon', 'Hôtel Barrière Lille']) await page.getByRole('checkbox', { name: new RegExp(`^${n}(?!-)`) }).first().check()
  await btn(/Générer les dossiers sélectionnés/).click(); await page.getByText('3 documents prêts').waitFor(); const w = page.waitForEvent('download'); await btn('ZIP des PDF').or(btn(/^ZIP(?! Word)/)).first().click(); const z = await JSZip.loadAsync(await save(w, 'dossiers.zip')); const pdfs = Object.values(z.files).filter((f) => f.name.endsWith('.pdf')); check(pdfs.length === 3, `${pdfs.length} PDF`)
  const docs = (await api('/api/documents')).body.filter((d) => d.type === 'dossier'); const t = await Promise.all(docs.map(async (d) => JSON.stringify((await api(`/api/documents/${d.id}`)).body.document.sections))); check(new Set(t).size === t.length, 'dossiers identiques')
})
await step('Modèle personnel avec variables', async () => {
  await go('/generateur'); await page.getByRole('tab', { name: 'Modèles personnels' }).click(); await btn('Nouveau modèle').click(); const d = page.getByRole('dialog'); await d.getByLabel('Nom du modèle').fill('Mon modèle'); await d.getByLabel('Objet').fill('Pour {{nom_entreprise}}'); await d.getByLabel('Texte').fill('Bonjour, '); await d.getByRole('button', { name: 'Nom de l’entreprise' }).click(); await d.getByRole('button', { name: 'Enregistrer' }).click(); await d.waitFor({ state: 'detached' })
  const t = (await api('/api/data/templates')).body[0]; const g = await api('/api/generate', 'POST', { partnerId: pid, type: 'modele', templateId: t.id }); const doc = (await api(`/api/documents/${g.body.id}`)).body.document; check(doc.subject === `Pour ${NAME}` && doc.sections[0].content.includes(NAME), 'variables non remplacées')
})
await step('Calendrier : ajouter et terminer une relance', async () => {
  await go('/calendrier'); await btn('Ajouter une date').click(); const d = page.getByRole('dialog'); await d.getByLabel('Titre').fill('Appeler le traiteur'); await d.getByRole('button', { name: 'Enregistrer' }).click(); await d.waitFor({ state: 'detached' }); const li = page.locator('li', { hasText: 'Appeler le traiteur' }); await li.getByRole('button', { name: 'Fait' }).click(); await li.waitFor({ state: 'detached' }); await page.getByRole('tab', { name: 'Calendrier' }).click(); await page.getByRole('button', { name: 'Appeler le traiteur' }).waitFor()
})
await step('Bibliothèque : importer, renommer, retrouver', async () => {
  await go('/bibliotheque'); await btn('Importer un document').click(); const d = page.getByRole('dialog'); await d.locator('input[type=file]').setInputFiles({ name: 'devis.txt', mimeType: 'text/plain', buffer: Buffer.from('Devis de test') }); await d.getByRole('button', { name: 'Importer' }).click(); await d.waitFor({ state: 'detached' })
  await btn('Renommer ou classer devis').click(); await page.getByRole('dialog').getByLabel('Titre').fill('Devis traiteur'); await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer' }).click(); await page.getByLabel('Rechercher un document').fill('traiteur'); const w = page.waitForEvent('download'); await btn('Télécharger Devis traiteur').click(); check((await save(w, 'devis.txt')).toString() === 'Devis de test', 'fichier altéré')
})
await step('Offres : valider un droit et proposer', async () => {
  await go('/offres'); await btn('Proposer à un prospect').first().click(); const d = page.getByRole('dialog'); await d.getByLabel('Prospect').selectOption({ label: 'Cofidis' }); await d.getByRole('button', { name: 'Créer la proposition' }).click(); await d.getByRole('link', { name: 'Ouvrir la proposition' }).waitFor(); const p = (await api('/api/data/partners')).body.find((x) => x.name === 'Cofidis'); check(p.offerId && p.amountRequested > 0, 'offre non associée')
})
await step('Import CSV puis export Excel et CSV', async () => {
  await go('/partenaires'); await btn(/importer/i).first().click(); const d = page.getByRole('dialog'); await d.locator('input[type=file]').setInputFiles({ name: 'liste.csv', mimeType: 'text/csv', buffer: Buffer.from('Entreprise;Ville;Email\nSociété Import Test;Lille;contact@import.example\nAir France;Paris;\n') }); await d.getByRole('button', { name: /importer|valider|suivant/i }).last().click()
  await page.waitForFunction(async () => (await (await fetch('/api/data/partners')).json()).some((p) => p.name === 'Société Import Test')); const ps = (await api('/api/data/partners')).body; check(ps.filter((p) => p.name === 'Air France').length === 1, 'doublon importé')
  for (const f of ['xlsx', 'csv']) { const r = await page.request.get(`${URL_}/api/export?format=${f}`); check(r.ok() && (await r.body()).length > 1000, `export ${f}`); fs.writeFileSync(`${OUT}/export.${f === 'csv' ? 'zip' : f}`, await r.body()) }
})
await step('Assistant : répond, propose, attend la confirmation', async () => {
  await go('/'); await btn(/assistant/i).first().click(); const a = page.getByRole('complementary', { name: 'Assistant' }), ask = async (t) => { await a.getByLabel('Votre demande').fill(t); await btn('Envoyer la demande').click() }
  await ask('Combien me manque-t-il pour financer le week-end ?'); await a.getByText(/il reste 39.396/).waitFor(); await ask('Ajoute Société Assistant à mes prospects'); await a.getByRole('button', { name: 'Confirmer' }).waitFor(); check(!(await api('/api/data/partners')).body.some((p) => p.name === 'Société Assistant'), 'ajout sans confirmation'); await a.getByRole('button', { name: 'Confirmer' }).click(); await a.getByText('Confirmée').waitFor(); check((await api('/api/data/partners')).body.some((p) => p.name === 'Société Assistant'), 'ajout absent')
  for (const [q, rx] of [['Quels partenaires dois-je contacter aujourd’hui ?', /contacter en priorité/], ['Quels sponsors pourraient prendre en charge l’hôtel ?', /Barrière/], ['Trouve-moi dix entreprises de sécurité dans la région lilloise', /jusqu’à 10/], ['Prépare une relance pour Cofidis', /relance/i]]) { await ask(q); await a.getByText(rx).last().waitFor() }
})
await step('Rôles et accès sans connexion', async () => {
  check((await fetch(`${URL_}/api/data/partners`)).status === 401, 'API ouverte'); check((await fetch(`${URL_}/api/data/partners`, { method: 'POST', headers: { Origin: 'https://pirate.example', 'Content-Type': 'application/json' }, body: '{}' })).status >= 401, 'origine acceptée')
  check((await api('/api/users', 'POST', { name: 'Lecteur', email: 'lecteur@exemple.test', role: 'lecture', password: PASS })).status < 300, 'compte non créé'); const c2 = await browser.newContext(), p2 = await c2.newPage(); await p2.goto(URL_); await p2.getByLabel('Adresse email').fill('lecteur@exemple.test'); await p2.getByLabel('Mot de passe').fill(PASS); await p2.getByRole('button', { name: 'Se connecter' }).click(); await p2.waitForURL(`${URL_}/`)
  const st = (u, m, d) => p2.evaluate(async ([u, m, d]) => (await fetch(u, { method: m, headers: { 'Content-Type': 'application/json' }, body: d && JSON.stringify(d) })).status, [u, m, d]); check((await st('/api/data/partners', 'GET')) === 200, 'lecture refusée'); for (const [u, m, d] of [[`/api/data/partners/${pid}`, 'DELETE'], ['/api/data/partners', 'POST', { name: 'X interdit' }], ['/api/backup', 'GET'], ['/api/generate', 'POST', { partnerId: pid, type: 'dossier' }], ['/api/settings/app', 'PUT', { openingBalance: 9 }], ['/api/users', 'GET']]) check((await st(u, m, d)) === 403, `${m} ${u} autorisé en lecture seule`); await c2.close()
})
await step('Sauvegarde puis restauration', async () => {
  const b = await (await page.request.get(`${URL_}/api/backup`)).json(), n = (await api('/api/data/partners')).body.length; check(!JSON.stringify(b).includes('passwordHash'), 'mots de passe dans la sauvegarde'); await api(`/api/data/partners/${pid}`, 'DELETE'); check((await api('/api/data/partners')).body.length === n - 1, 'suppression')
  await go('/parametres'); await page.getByLabel('Fichier de sauvegarde').setInputFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(b)) }); await btn('Remplacer les données').click(); await page.getByText(/Sauvegarde restaurée/).waitFor(); const f = (await api(`/api/partners/${pid}`)).body; check(f.partner.name === NAME && f.contributions.length === 2 && f.documents.length >= 2, 'données incomplètes'); check((await api('/api/finance')).body.weekend.netBudget === 42396, 'budget non restauré')
})
await step('Persistance après redémarrage du serveur, puis passage en mode IA', async () => {
  await halt(); await boot({ ANTHROPIC_API_KEY: 'cle-factice', ANTHROPIC_BASE_URL: `http://127.0.0.1:${MOCK}` }); await go('/'); check((await api('/api/finance')).body.weekend.netBudget === 42396, 'données perdues'); check((await api('/api/status')).body.ai === true, 'IA inactive')
})
await step('2 et 3. Recherche par IA : sources affichées, inventions écartées', async () => {
  await go(`/partenaires/${pid}`); await btn('Rechercher et compléter automatiquement').click(); const d = page.getByRole('dialog'); await d.getByText('03 20 99 00 11').first().waitFor(); check((await d.getByRole('link', { name: /dojo-equipement\.example/ }).count()) > 0, 'aucune source'); check(await d.getByText('Vérifiée').first().isVisible(), 'statut absent'); await page.screenshot({ path: `${OUT}/recherche.png` })
  const r = (await api(`/api/partners/${pid}`)).body.pendingResearch.result, vals = JSON.stringify([r.facts, r.contacts]); check(!/invent/i.test(vals), `invention conservée : ${vals.match(/[^"]*invent[^"]*/i)?.[0]}`); check(r.warnings.length >= 2, 'aucun avertissement'); check((await api(`/api/partners/${pid}`)).body.partner.phone === '03 20 00 00 01', 'enregistré sans validation')
  await d.getByRole('checkbox', { name: /Email général/ }).check(); await btn('Valider et enregistrer la sélection').click(); await d.waitFor({ state: 'detached' }); const p = (await api(`/api/partners/${pid}`)).body; check(p.partner.email === 'contact@dojo-equipement.example' && p.partner.meta.email.url, 'email ou source absents'); check(p.partner.phone === '03 20 00 00 01', 'saisie manuelle écrasée'); check(p.contacts.length === 1 && !p.contacts[0].email, 'interlocuteur incorrect')
})
await step('Cache, coût et texte d’IA suspect signalé', async () => {
  const n = calls.length, r = await api('/api/research', 'POST', { name: NAME, partnerId: pid }); check(r.body.cached && calls.length === n, 'recherche refaite'); check((await api('/api/status')).body.spend > 0, 'coût non suivi')
  const g = await api('/api/generate', 'POST', { partnerId: pid, type: 'mail_contact' }); check(g.status < 300, JSON.stringify(g.body)); check(JSON.stringify(g.body.warnings).includes('987'), 'montant inventé non signalé'); const m = calls.filter((c) => c.body); check(m.every((c) => c.path === '/v1/messages'), 'appel inattendu')
  const as = await api('/api/assistant', 'POST', { messages: [{ role: 'user', text: 'Recherche Decathlon' }] }); check(as.body.actions?.[0]?.kind === 'research', JSON.stringify(as.body))
})
await step('Aucune clé dans le navigateur ni requête externe', async () => { const h = await (await page.request.get(URL_)).text(); check(!h.includes('cle-factice') && !JSON.stringify((await api('/api/status')).body).includes('cle-factice'), 'clé exposée'); check(!external.length, external.join()) })
await step('18. Smartphone : toutes les rubriques sans débordement', async () => {
  const m = await browser.newContext({ ...playwright.devices['iPhone 13'], storageState: await ctx.storageState(), locale: 'fr-FR' }), old = page; page = await m.newPage(); page.setDefaultTimeout(12000); watch(page); const bad = []
  for (const u of ['/', '/evenement', '/partenaires', `/partenaires/${pid}`, '/recherche', '/generateur', `/documents/${docId}`, '/pipeline', '/checklist', '/budget', '/calendrier', '/bibliotheque', '/offres', '/parametres']) { await go(u); await page.waitForLoadState('networkidle'); const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 1) bad.push(`${u} (+${o}px)`); await page.screenshot({ path: `${OUT}/mobile${u.replace(/\W+/g, '-').slice(0, 20)}.png`, fullPage: u === '/' }) }
  await go('/pipeline'); await page.waitForLoadState('networkidle'); await page.getByLabel('Colonne affichée').selectOption('a_contacter'); await page.getByLabel('Statut de Venum').selectOption('en_discussion'); await page.waitForFunction(async () => (await (await fetch('/api/data/partners')).json()).find((p) => p.name === 'Venum').status === 'en_discussion')
  await m.close(); page = old; check(!bad.length, `débordement : ${bad.join(', ')}`)
})
await step('Captures clair et sombre, sans erreur de console', async () => {
  const urls = ['/', '/evenement', '/partenaires', `/partenaires/${pid}`, '/recherche', '/generateur', `/documents/${docId}`, '/pipeline', '/checklist', '/budget', '/calendrier', '/bibliotheque', '/offres', '/parametres']
  await Promise.all(['light', 'dark'].flatMap((s) => [0, 1].map(async (k) => { const p = await ctx.newPage(); watch(p); await p.emulateMedia({ colorScheme: s }); for (const u of urls.filter((_, i) => i % 2 === k)) { await p.goto(URL_ + u); await p.locator('h1').first().waitFor(); await p.waitForLoadState('networkidle'); await p.screenshot({ path: `${OUT}/${s}${u.replace(/\W+/g, '-').slice(0, 20)}.png` }) } await p.close() })))
  const e = consoleErrors.filter((x) => !/status of (401|403|409)/.test(x)); check(!e.length, [...new Set(e)].slice(0, 5).join('\n'))
})
await browser.close(); await halt(); srv.close()
console.log(`\n${results.length} réussis, ${failed} en échec. Fichiers produits : ${OUT}`)
process.exit(failed ? 1 : 0)

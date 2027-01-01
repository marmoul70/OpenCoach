// Contrôle visuel des pages : chaque page en 360 px clair, 390 px sombre et 1280 px.
// Échoue sur une erreur JavaScript, un débordement horizontal ou un texte de moins de 13 px ;
// garde une capture de chaque page (pièce jointe de la CI).
//
//   node tests/visual/pages.mjs <adresse de l'écran> <dossier de sortie>
//
// Navigateur : celui de playwright-core (npx playwright-core install chromium-headless-shell),
// ou PLAYWRIGHT_CHROMIUM pour en donner un autre.

import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(path.resolve('frontend/package.json'))
const { chromium } = require('playwright-core')

const [base, out] = process.argv.slice(2)
const ids = JSON.parse(fs.readFileSync(path.join(out, 'ids.json'), 'utf8'))

// VISUAL_PAGES=coach,meteo : ces pages seulement.
const ONLY = (process.env.VISUAL_PAGES ?? '').split(',').filter(Boolean)
const PAGES = [
  ['aujourdhui', '/'], ['plan', '/training'], ['activites', '/activities'], ['forme', '/health'],
  ['progression', '/progression'], ['courses', '/races'], ['course', `/races/${ids.race}`],
  ['coach', '/coach'], ['meteo', '/weather'], ['ressenti', '/feeling'], ['renfo', '/strength'],
  ['bibliotheque', '/library'], ['exercices', '/library?view=exercises'], ['navigation', '/navigation'],
  ['parcours', `/navigation/${ids.route}`], ['materiel', '/equipment'], ['nutrition', '/nutrition'],
  ['budget', '/budget'], ['bilan', '/season'], ['rappels', '/reminders'], ['notifications', '/notifications'],
  ['profil', '/profile'], ['profil-sportif', '/profile/sport'], ['documents', '/profile/documents'],
  ['reglages', '/settings'], ['administration', '/admin'], ['documentation', '/help'],
  ...(ids.session ? [['seance', `/training/${ids.session}`]] : []),
  ...(ids.activity ? [['sortie', ids.activity]] : []),
]
const VIEWS = [
  { name: '360', width: 360, height: 780, mobile: true, theme: 'light' },
  { name: '390-sombre', width: 390, height: 844, mobile: true, theme: 'dark' },
  { name: '1280', width: 1280, height: 860, mobile: false, theme: 'light' },
]
// Bruit connu, sans rapport avec la page : fichier de version absent en développement, ressources extérieures.
const IGNORED = [/version\.json/, /Failed to load resource/, /tile\.|openstreetmap|ign\.fr|open-meteo/i]

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM } : {})
const problems = []
const host = new URL(base).hostname

for (const view of VIEWS) {
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    isMobile: view.mobile, hasTouch: view.mobile, locale: 'fr-FR', colorScheme: view.theme,
  })
  await context.addCookies([{ name: 'opencoach_session', value: ids.cookie, domain: host, path: '/' }])
  await context.addInitScript(theme => {
    localStorage.setItem('opencoach-theme', theme)
    localStorage.setItem('opencoach.welcome.done', '1')
    localStorage.setItem('opencoach.whatsNew.seen', '9.9.9')
  }, view.theme)
  for (const [name, address] of PAGES.filter(([name]) => !ONLY.length || ONLY.includes(name))) {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(String(error).slice(0, 200)))
    page.on('console', message => {
      if (message.type() === 'error' && !IGNORED.some(pattern => pattern.test(message.text()))) errors.push(message.text().slice(0, 200))
    })
    await page.goto(base + address, { waitUntil: 'load' })
    // La page se dessine d'abord, puis le contenu remplace les squelettes : sans titre, on n'a encore rien vu.
    await page.waitForSelector('h1, h2, form', { timeout: 6000 }).catch(() => {})
    await page.waitForTimeout(300)
    await page.waitForFunction(() => !document.querySelector('.oc-skeleton'), null, { timeout: 8000 })
      .catch(() => errors.push('encore en chargement après 8 s'))
    await page.waitForTimeout(500)
    const found = await page.evaluate(() => {
      const width = document.documentElement.clientWidth
      const overflow = document.documentElement.scrollWidth - width
      const small = []
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const node = walker.currentNode
        const text = node.textContent?.trim()
        const element = node.parentElement
        if (!text || !element || element.closest('svg, .leaflet-container, [aria-hidden="true"], .sr-only')) continue
        const box = element.getBoundingClientRect()
        if (box.width === 0 || box.height === 0) continue
        const size = parseFloat(getComputedStyle(element).fontSize)
        if (size < 12.5) small.push(`${size}px « ${text.slice(0, 30)} »`)
      }
      return { overflow, small: [...new Set(small)].slice(0, 5) }
    })
    const file = path.join(out, `${name}-${view.name}.png`)
    await page.screenshot({ path: file })
    if (found.overflow > 1) problems.push(`${name} ${view.name} : déborde de ${found.overflow} px`)
    if (found.small.length) problems.push(`${name} ${view.name} : texte trop petit ${found.small.join(', ')}`)
    for (const error of errors) problems.push(`${name} ${view.name} : erreur « ${error} »`)
    await page.close()
  }
  await context.close()
}
await browser.close()

console.log(`${ONLY.length || PAGES.length} pages × ${VIEWS.length} tailles contrôlées.`)
if (problems.length) {
  console.log(problems.map(line => `✗ ${line}`).join('\n'))
  process.exit(1)
}
console.log('Aucun débordement, aucun texte trop petit, aucune erreur.')

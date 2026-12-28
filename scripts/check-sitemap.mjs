// Verify every sitemap lastmod against the page's own content.
//
// The date is only worth anything if it says "this page's content changed
// today", so this checks the three things that make it true:
//   1. every URL carries a lastmod in YYYY-MM-DD form;
//   2. every URL is pinned in scripts/sitemap-lastmod.json, and the pinned
//      fingerprint still matches the page's content (shared head tags ignored,
//      the same rule generate-sitemap-lastmod.mjs applies);
//   3. the sitemap carries the pinned date, and the dates are not all one
//      build-day stamp.
// Run after `npm run content`. Exits 1 with one line per problem.
import fs from 'node:fs'
import path from 'node:path'
import { BASE, readUrlEntries } from './sitemap-files.mjs'
import { contentFingerprint, shellFingerprint } from './head-links.mjs'

const MANIFEST = 'scripts/sitemap-lastmod.json'
let manifest = {}
try {
  manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
} catch {}

const entries = readUrlEntries()
if (!entries.length) {
  console.log('sitemap: no url entries')
  process.exit(1)
}

const problems = []
const dates = new Set()
for (const { loc, lastmod } of entries) {
  if (!lastmod) {
    problems.push(`${loc}: no <lastmod>`)
    continue
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) {
    problems.push(`${loc}: lastmod not YYYY-MM-DD (${lastmod})`)
    continue
  }
  dates.add(lastmod)
  const rel = loc.startsWith(BASE) ? loc.slice(BASE.length) : ''
  if (!rel.startsWith('/')) {
    problems.push(`${loc}: outside ${BASE}`)
    continue
  }
  const file = path.join('public', rel.endsWith('/') ? `${rel}index.html` : rel)
  let html = null
  try {
    html = fs.readFileSync(file, 'utf8')
  } catch {}
  if (html === null && loc !== `${BASE}/`) {
    problems.push(`${loc}: no page file at ${file}`)
    continue
  }
  const pin = manifest[loc]
  if (!pin) {
    problems.push(`${loc}: not pinned in ${MANIFEST} (run npm run content)`)
    continue
  }
  const hash = html === null ? shellFingerprint() : contentFingerprint(html)
  if (pin.hash !== hash) {
    problems.push(`${loc}: content changed after its date was pinned (run npm run content)`)
  } else if (pin.date !== lastmod) {
    problems.push(`${loc}: lastmod ${lastmod} != pinned ${pin.date}`)
  }
}
if (dates.size < 2) {
  problems.push(`sitemap: all ${entries.length} lastmod values identical (${[...dates][0]}); a build-day stamp is not a content change`)
}

console.log(
  problems.join('\n') ||
    `sitemap lastmod: ok (${entries.length} urls, ${dates.size} distinct dates, each pinned to its content)`,
)
process.exit(problems.length ? 1 : 0)

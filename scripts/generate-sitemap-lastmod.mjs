/**
 * Pins the sitemap lastmod of every /welcome/ page to the date its bytes last
 * changed.
 *
 * Those pages are generated at build time and are not committed, so no git
 * history describes them, and their generators change often: deriving the date
 * from the generator's own commit bumped all 245 of them on any template edit,
 * and the earlier fallback stamped every one with the build date. Both make
 * lastmod move on every build, which is exactly the signal Google stops
 * trusting.
 *
 * This runs at the end of `npm run content`, after every page exists. For each
 * /welcome/ URL it hashes the generated file and compares it with the pinned
 * record in scripts/sitemap-lastmod.json:
 *   - same bytes  -> keep the pinned date (a rebuild changes nothing)
 *   - new bytes   -> today's date, and the record is updated
 * Articles and watch pages keep their own content-derived dates: this script
 * only touches /welcome/ entries.
 *
 * The manifest is committed, so the date a page gets in CI is the date its
 * content changed in the repository, not the date of the build.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { writeSitemapIndex } from './sitemap-files.mjs'

const BASE = 'https://bishoynabilanis.github.io/jessica'
// The /welcome/ pages live in the pages child; the index carries no URL entries.
const SITEMAP_FILES = ['public/sitemap-pages.xml', 'public/sitemap-articles.xml']
const MANIFEST = 'scripts/sitemap-lastmod.json'

const today = new Date().toISOString().slice(0, 10)

function pageFile(loc) {
  if (!loc.startsWith(BASE)) return null
  let rel = loc.slice(BASE.length)
  if (!rel.startsWith('/')) return null
  if (rel.endsWith('/')) rel += 'index.html'
  return path.join('public', rel)
}

function hashOf(file) {
  try {
    return crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex')
  } catch {
    return null
  }
}

let manifest = {}
try {
  manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
} catch {}

const next = {}
let pinned = 0
let changed = 0
let skipped = 0

const URL_RE = /(<url>\s*<loc>([^<]+)<\/loc>)(\s*<lastmod>([^<]+)<\/lastmod>)?/g
for (const file of SITEMAP_FILES) {
  if (!fs.existsSync(file)) continue
  const original = fs.readFileSync(file, 'utf8')
  const updated = original.replace(URL_RE, (match, head, loc) => {
    if (!loc.includes('/welcome/')) return match
    const page = pageFile(loc)
    const hash = page ? hashOf(page) : null
    if (!hash) {
      skipped += 1
      return match
    }
    const prev = manifest[loc]
    let date
    if (prev && prev.hash === hash && /^\d{4}-\d{2}-\d{2}$/.test(prev.date)) {
      date = prev.date
      pinned += 1
    } else {
      date = today
      changed += 1
    }
    next[loc] = { hash, date }
    return `${head}\n    <lastmod>${date}</lastmod>`
  })
  if (updated !== original) fs.writeFileSync(file, updated)
}

// The index over the children describes what is on disk now.
writeSitemapIndex()
fs.writeFileSync(MANIFEST, JSON.stringify(next, null, 1) + '\n')
console.log(
  `sitemap lastmod: ${Object.keys(next).length} welcome page(s) — ${pinned} unchanged, ${changed} changed, ${skipped} without a file`,
)

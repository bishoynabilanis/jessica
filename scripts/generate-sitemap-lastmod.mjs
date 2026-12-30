/**
 * Pins every sitemap lastmod to the date its page's *content* last changed.
 *
 * The pages are generated at build time and are not committed, so no git
 * history describes them, and their generators change often. Deriving the date
 * from a generator's commit bumped every page on any template edit; deriving it
 * from the page's own bytes bumped every page whenever a shared head tag
 * changed (PR #409 added three of them to 612 pages and stamped the whole
 * sitemap with the build day); and the earliest fallback stamped every page
 * with the build date. All three make lastmod move without a content change,
 * which is exactly the signal Google stops trusting.
 *
 * So the rule is content, not bytes: for each URL this hashes the page with the
 * shared head tags removed (scripts/head-links.mjs owns that list) and compares
 * it with the pinned record in scripts/sitemap-lastmod.json:
 *   - same content  -> keep the pinned date (a rebuild or a shared head edit
 *                      changes nothing)
 *   - new content   -> today's date, and the record is updated
 *
 * The manifest is committed, so the date a page gets in CI is the date its
 * content changed in the repository, not the date of the build. This runs at
 * the end of `npm run content`, after every page exists, and it is the only
 * writer of <lastmod>: whatever a generator put there is replaced here.
 */
import fs from 'node:fs'
import path from 'node:path'
import { BASE, SITEMAP_CHILDREN, writeSitemapIndex } from './sitemap-files.mjs'
import { contentFingerprint, keptPinnedDate, shellFingerprint, todayDubai } from './head-links.mjs'

const MANIFEST = 'scripts/sitemap-lastmod.json'
const today = todayDubai()

function pageFile(loc) {
  if (!loc.startsWith(BASE)) return null
  const rel = loc.slice(BASE.length)
  if (!rel.startsWith('/')) return null
  return path.join('public', rel.endsWith('/') ? `${rel}index.html` : rel)
}

let manifest = {}
try {
  manifest = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
} catch {}

const next = {}
let total = 0
let pinned = 0
let changed = 0
let migrated = 0
let skipped = 0

const URL_RE = /(<url>\s*<loc>([^<]+)<\/loc>)((\s*)<lastmod>([^<]+)<\/lastmod>)?/g
for (const file of SITEMAP_CHILDREN) {
  if (!fs.existsSync(file)) continue
  const original = fs.readFileSync(file, 'utf8')
  const updated = original.replace(URL_RE, (match, head, loc, _block, ws) => {
    total += 1
    const page = pageFile(loc)
    let html = null
    if (page) {
      try {
        html = fs.readFileSync(page, 'utf8')
      } catch {}
    }
    const hash = html !== null ? contentFingerprint(html) : loc === `${BASE}/` ? shellFingerprint() : null
    if (hash === null) {
      skipped += 1
      return match
    }
    const prev = manifest[loc]
    let date
    // The site root has no built page here: its content is the app shell's sources,
    // so it pins on the shell fingerprint alone.
    const kept = !prev
      ? null
      : html !== null
        ? keptPinnedDate(prev, html)
        : prev.hash === hash && /^\d{4}-\d{2}-\d{2}$/.test(prev.date || '')
          ? prev.date
          : null
    if (kept && prev.hash === hash) {
      date = kept
      pinned += 1
    } else if (kept) {
      // The rule changed, the page did not: keep the date it earned and store the
      // hash under the new rule, so the next run pins it normally.
      date = prev.date
      migrated += 1
    } else {
      date = today
      changed += 1
    }
    next[loc] = { hash, date }
    // Keep whatever indentation the entry already uses; only the date changes.
    return `${head}${ws || '\n  '}<lastmod>${date}</lastmod>`
  })
  if (updated !== original) fs.writeFileSync(file, updated)
}

// The index over the children describes what is on disk now.
writeSitemapIndex()
fs.writeFileSync(MANIFEST, `${JSON.stringify(next, null, 1)}\n`)
console.log(
  `sitemap lastmod: ${total} url(s) — ${pinned} unchanged, ${changed} changed, ${skipped} without a file${migrated ? `, ${migrated} re-hashed under the new rule` : ''}`,
)

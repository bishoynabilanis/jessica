/**
 * Announces the site's feed on every /welcome/ page.
 *
 * /welcome/feed.xml exists and the article and watch pages link it, but only 58
 * of the 245 /welcome/ pages did: someone landing on a book or topic page from
 * search had no way to follow what gets added. This puts the same
 * <link rel="alternate"> the rest of the site uses on the pages that lacked it,
 * with the title those pages already use.
 *
 * Runs at the end of `npm run content`, after the welcome generators, and never
 * touches a page that already announces the feed. Idempotent: a second run
 * rewrites nothing.
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = 'public/welcome'
const FEED = 'https://bishoynabilanis.github.io/jessica/welcome/feed.xml'
const TAG = `<link rel="alternate" type="application/rss+xml" title="Jessica — صفحات المذاكرة" href="${FEED}">`
const HAS_FEED = /<link[^>]+rel=["']alternate["'][^>]+type=["']application\/rss\+xml["']/i

function pages(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...pages(full))
    else if (entry.name === 'index.html') out.push(full)
  }
  return out
}

let checked = 0
let added = 0
let already = 0
let skipped = 0

for (const file of pages(ROOT)) {
  const html = fs.readFileSync(file, 'utf8')
  checked += 1
  if (HAS_FEED.test(html)) {
    already += 1
    continue
  }
  if (!/<\/title>/i.test(html)) {
    skipped += 1
    continue
  }
  fs.writeFileSync(file, html.replace(/<\/title>/i, (m) => `${m}\n${TAG}`))
  added += 1
}

console.log(`welcome feed link: ${checked} page(s) checked — ${added} added, ${already} already there, ${skipped} skipped`)

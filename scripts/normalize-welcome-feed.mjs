/**
 * Announces the site's feed on every /welcome/ page.
 *
 * /welcome/feed.xml exists and the article and watch pages link it, but only 58
 * of the 245 /welcome/ pages did: someone landing on a book or topic page from
 * search had no way to follow what gets added. This puts the same
 * <link rel="alternate"> the rest of the site uses on the pages that lacked it,
 * named with the feed's own <title> so the link names the document it points
 * at. The link is listed in SHARED_HEAD_STRIP: it is shared head markup, not
 * content, so it must not move any page's lastmod.
 *
 * Runs at the end of `npm run content`, after the welcome generators, and never
 * touches a page that already announces the feed. Idempotent: a second run
 * rewrites nothing.
 *
 * `--check` reports the work instead of doing it and exits non-zero if any page
 * still needs the link, so a test can measure the tree without repairing it
 * first. WELCOME_FEED_ROOT points the script at another tree, which is how the
 * test exercises the write path without touching public/.
 */
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.env.WELCOME_FEED_ROOT || 'public/welcome'
const CHECK = process.argv.includes('--check')
const FEED = 'https://bishoynabilanis.github.io/jessica/welcome/feed.xml'
const TITLE = 'Jessica — كتب الوزارة، مدرس ذكي، واختبار ٦٠ ثانية'
const TAG = `<link rel="alternate" type="application/rss+xml" title="${TITLE}" href="${FEED}">`
const HAS_FEED = /<link[^>]+rel=["']alternate["'][^>]+type=["']application\/rss\+xml["']/i
const FEED_TAG_RE = /<link[^>]+rel=["']alternate["'][^>]+type=["']application\/rss\+xml["'][^>]*>/gi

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
let renamed = 0
let already = 0
let skipped = 0
const wouldFix = []

for (const file of pages(ROOT)) {
  const html = fs.readFileSync(file, 'utf8')
  checked += 1
  if (HAS_FEED.test(html)) {
    // One feed, one name: pages that already announced it carried two other
    // titles for the same document. Rewrite the attribute only; the tag is
    // stripped from the content fingerprint, so this moves no lastmod.
    const fixed = html.replace(FEED_TAG_RE, (m) => (/title=["'][^"']*["']/.test(m) ? m.replace(/title=["'][^"']*["']/, `title="${TITLE}"`) : m))
    if (fixed !== html) {
      if (CHECK) wouldFix.push(file)
      else fs.writeFileSync(file, fixed)
      renamed += 1
    } else {
      already += 1
    }
    continue
  }
  if (!/<\/title>/i.test(html)) {
    skipped += 1
    continue
  }
  if (CHECK) wouldFix.push(file)
  else fs.writeFileSync(file, html.replace(/<\/title>/i, (m) => `${m}\n${TAG}`))
  added += 1
}

if (CHECK) {
  if (wouldFix.length) {
    console.error(
      `welcome feed link: ${wouldFix.length} page(s) still need the feed link — run node scripts/normalize-welcome-feed.mjs\n  ` +
        wouldFix.slice(0, 10).join('\n  '),
    )
    process.exit(1)
  }
  console.log(`welcome feed link: --check ok (${checked} page(s) checked, ${already} already right, ${skipped} skipped)`)
} else {
  console.log(
    `welcome feed link: ${checked} page(s) checked — ${added} added, ${renamed} renamed, ${already} already right, ${skipped} skipped`,
  )
}

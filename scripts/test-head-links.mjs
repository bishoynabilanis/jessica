/**
 * Guard for scripts/normalize-head.mjs.
 *
 * Proves three things, and fails loudly if any stops being true:
 *   1. every page in public/ carries exactly one of every shared head tag
 *      (no page missed, no duplicates);
 *   2. the normalizer is idempotent — a second run rewrites nothing;
 *   3. it actually inserts the tags on a page that lacks them, and it leaves a
 *      page that already has them alone (so the count check above is what
 *      catches a duplicate, not a silent dedupe).
 *
 * HEADLINKS_BAD=1 skips the normalizer on the fixture, so the page stays
 * without the tags and the guard must fail — that is how we know it bites.
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { SHARED_HEAD_TAGS } from './head-links.mjs'

const BAD = process.env.HEADLINKS_BAD === '1'
const FIXTURE_DIR = 'public/__headlinks-test'
const FIXTURE = path.join(FIXTURE_DIR, 'index.html')
const RUN = ['scripts/normalize-head.mjs']

const run = () => execFileSync('node', RUN, { encoding: 'utf8' })
const count = (html, re) => (html.match(re) || []).length
/* One counter per shared head tag, derived from the same list the normalizer
   writes, so a new shared tag is guarded the moment it is added. */
const SHARED = SHARED_HEAD_TAGS.map(([name, re, , skip]) => [name, new RegExp(re.source, 'gi'), skip])
const counterFor = (name) => (SHARED.find(([n]) => n === name) || [null, /(?!)/g])[1]
const MANIFEST = counterFor('manifest')

const failures = []
const page = (title, body) => `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<title>${title}</title>
${body}
</head>
<body><p>fixture</p></body>
</html>
`

fs.rmSync(FIXTURE_DIR, { recursive: true, force: true })
fs.mkdirSync(FIXTURE_DIR, { recursive: true })
try {
  // 1. a page with none of the tags gets exactly one of each
  fs.writeFileSync(FIXTURE, page('بدون وسوم', ''))
  if (!BAD) run()
  let html = fs.readFileSync(FIXTURE, 'utf8')
  for (const [name, re] of SHARED) {
    const n = count(html, re)
    if (n !== 1) failures.push(`page without tags: expected 1 ${name}, got ${n}`)
  }

  // 2. a page that already has them is not touched again (idempotent)
  const before = fs.readFileSync(FIXTURE, 'utf8')
  run()
  if (fs.readFileSync(FIXTURE, 'utf8') !== before) failures.push('second run rewrote a page that was already complete')

  // 3. duplicates stay duplicates: the normalizer never dedupes, so the tree
  //    check below is a real guard
  fs.writeFileSync(FIXTURE, page('مكرر', `${'<link rel="manifest" href="/jessica/manifest.webmanifest">'.repeat(2)}`))
  run()
  html = fs.readFileSync(FIXTURE, 'utf8')
  const dupCount = count(html, MANIFEST)
  if (dupCount !== 2) {
    failures.push(`duplicate fixture: expected the normalizer to leave 2 manifest link(s), got ${dupCount}`)
  }
} finally {
  fs.rmSync(FIXTURE_DIR, { recursive: true, force: true })
}

// 4. the real tree: every page exactly once
const files = []
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name.endsWith('.html')) files.push(full)
  }
}
walk('public')
let checked = 0
const wrong = []
for (const file of files) {
  const html = fs.readFileSync(file, 'utf8')
  if (!/<head[^>]*>/i.test(html)) continue
  checked += 1
  /* A tag may declare itself inapplicable to a page (the analytics tag on the
     birthday card page, which bans every network call). Those pages expect 0. */
  const bad = SHARED
    .map(([name, re, skip]) => [name, count(html, re), skip && skip(file) ? 0 : 1])
    .filter(([, n, want]) => n !== want)
  if (bad.length) wrong.push(`${file}: ${bad.map(([name, n]) => `${name} ${n}`).join(', ')}`)
  /* Presence is not enough: the locale has to match the page's own language.
     A page that says lang="en" carrying an Arabic locale is the mistake this
     line exists to catch. */
  const lang = (html.match(/<html[^>]*\blang=["']([A-Za-z-]+)/) || [])[1] || ''
  const loc = (html.match(/property=["']og:locale["'] content=["']([^"']*)/) || [])[1] || ''
  if (lang.toLowerCase().startsWith('ar') && loc !== 'ar_EG') wrong.push(`${file}: lang=${lang} but og:locale ${loc || '(none)'}`)
  if (lang.toLowerCase().startsWith('en') && !/^en_/.test(loc)) wrong.push(`${file}: lang=${lang} but og:locale ${loc || '(none)'}`)
}
if (wrong.length) failures.push(...wrong.slice(0, 10))

if (failures.length) {
  console.error(failures.join('\n'))
  process.exit(1)
}
console.log(`head links: ok (${checked} page(s), exactly one of each shared head tag (${SHARED.map(([n]) => n).join(', ')}); idempotent${BAD ? '; BAD control bit' : ''})`)

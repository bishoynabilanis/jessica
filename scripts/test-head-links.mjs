/**
 * Guard for scripts/normalize-head.mjs.
 *
 * Proves three things, and fails loudly if any stops being true:
 *   1. every page in public/ carries exactly one manifest link, one
 *      apple-touch-icon and one theme-color (no page missed, no duplicates);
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

const BAD = process.env.HEADLINKS_BAD === '1'
const FIXTURE_DIR = 'public/__headlinks-test'
const FIXTURE = path.join(FIXTURE_DIR, 'index.html')
const RUN = ['scripts/normalize-head.mjs']

const run = () => execFileSync('node', RUN, { encoding: 'utf8' })
const count = (html, re) => (html.match(re) || []).length
const MANIFEST = /rel=["']manifest["']/gi
const APPLE = /rel=["']apple-touch-icon["']/gi
const THEME = /name=["']theme-color["']/gi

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
  const missing = { manifest: count(html, MANIFEST), apple: count(html, APPLE), theme: count(html, THEME) }
  for (const [name, n] of Object.entries(missing)) {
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
  const c = [count(html, MANIFEST), count(html, APPLE), count(html, THEME)]
  if (c.some((n) => n !== 1)) wrong.push(`${file}: manifest ${c[0]}, apple-touch-icon ${c[1]}, theme-color ${c[2]}`)
}
if (wrong.length) failures.push(...wrong.slice(0, 10))

if (failures.length) {
  console.error(failures.join('\n'))
  process.exit(1)
}
console.log(`head links: ok (${checked} page(s), exactly one manifest + apple-touch-icon + theme-color; idempotent${BAD ? '; BAD control bit' : ''})`)

/**
 * Guard for scripts/normalize-welcome-feed.mjs: every /welcome/ page announces
 * the feed exactly once, and a second run adds nothing.
 * WELCOME_FEED_BAD=1 skips the normalizer on a fixture page, so the check must
 * fail — that is how we know it bites.
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const BAD = process.env.WELCOME_FEED_BAD === '1'
const ROOT = 'public/welcome'
const FIXTURE_DIR = path.join(ROOT, '__feed-test')
const FIXTURE = path.join(FIXTURE_DIR, 'index.html')
const FEED_RE = /<link[^>]+type=["']application\/rss\+xml["']/gi

const failures = []
fs.rmSync(FIXTURE_DIR, { recursive: true, force: true })
fs.mkdirSync(FIXTURE_DIR, { recursive: true })
try {
  fs.writeFileSync(FIXTURE, '<!doctype html><html lang="ar"><head><title>اختبار</title></head><body>x</body></html>')
  if (!BAD) execFileSync('node', ['scripts/normalize-welcome-feed.mjs'], { encoding: 'utf8' })
  const n = (fs.readFileSync(FIXTURE, 'utf8').match(FEED_RE) || []).length
  if (n !== 1) failures.push(`fixture page: expected 1 feed link, got ${n}`)
  execFileSync('node', ['scripts/normalize-welcome-feed.mjs'], { encoding: 'utf8' })
  const twice = (fs.readFileSync(FIXTURE, 'utf8').match(FEED_RE) || []).length
  if (twice !== 1) failures.push(`fixture page: a second run left ${twice} feed link(s)`)
} finally {
  fs.rmSync(FIXTURE_DIR, { recursive: true, force: true })
}

const walk = (dir) => {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (entry.name === 'index.html') out.push(full)
  }
  return out
}
let checked = 0
for (const file of walk(ROOT)) {
  checked += 1
  const n = (fs.readFileSync(file, 'utf8').match(FEED_RE) || []).length
  if (n !== 1) failures.push(`${file}: ${n} feed link(s), expected 1`)
}

if (failures.length) {
  console.error(failures.slice(0, 10).join('\n'))
  process.exit(1)
}
console.log(`welcome feed link: ok (${checked} page(s), one feed link each${BAD ? '; BAD control bit' : ''})`)

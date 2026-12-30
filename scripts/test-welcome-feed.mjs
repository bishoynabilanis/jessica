/**
 * Guard for scripts/normalize-welcome-feed.mjs: every /welcome/ page announces
 * the feed exactly once, and a second run adds nothing.
 *
 * The check never writes into the tree. The committed pages are measured with
 * `--check`, which reports what it would change and exits non-zero; the write
 * path is exercised on a fixture directory in the OS temp dir via
 * WELCOME_FEED_ROOT. A check that ran the normalizer on public/ first would
 * repair the pages it is supposed to measure, so it could only ever pass.
 *
 * WELCOME_FEED_BAD=1 skips the normalizer on the fixture, so the check must
 * fail — that is how we know it bites.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const BAD = process.env.WELCOME_FEED_BAD === '1'
const ROOT = 'public/welcome'
const FEED_RE = /<link[^>]+type=["']application\/rss\+xml["']/gi
const failures = []

function run(args, env = {}) {
  try {
    return {
      code: 0,
      out: execFileSync('node', ['scripts/normalize-welcome-feed.mjs', ...args], {
        encoding: 'utf8',
        env: { ...process.env, ...env },
      }),
    }
  } catch (error) {
    return { code: error.status ?? 1, out: `${error.stdout || ''}${error.stderr || ''}` }
  }
}

// 1. The tree as committed must already be right, and measuring it writes nothing.
const check = run(['--check'])
if (check.code !== 0) failures.push(`public/welcome is not normalized (--check exited ${check.code}):\n${check.out.trim()}`)

// 2. Write behaviour, on a fixture outside the tree.
const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'welcome-feed-'))
const fixture = path.join(fixtureRoot, 'grades', 'index.html')
try {
  fs.mkdirSync(path.dirname(fixture), { recursive: true })
  fs.writeFileSync(fixture, '<!doctype html><html lang="ar"><head><title>اختبار</title></head><body>x</body></html>')
  const count = () => (fs.readFileSync(fixture, 'utf8').match(FEED_RE) || []).length

  if (!BAD) {
    const first = run([], { WELCOME_FEED_ROOT: fixtureRoot })
    if (first.code !== 0) failures.push(`fixture: normalizer exited ${first.code}: ${first.out.trim()}`)
  }
  if (count() !== 1) failures.push(`fixture page: expected 1 feed link, got ${count()}`)

  const second = run([], { WELCOME_FEED_ROOT: fixtureRoot })
  if (second.code !== 0) failures.push(`fixture: second run exited ${second.code}: ${second.out.trim()}`)
  if (count() !== 1) failures.push(`fixture page: a second run left ${count()} feed link(s)`)

  // and once it is right, --check must agree there is nothing left to do
  const settled = run(['--check'], { WELCOME_FEED_ROOT: fixtureRoot })
  if (settled.code !== 0) failures.push(`fixture: --check still reports work after a run:\n${settled.out.trim()}`)
} finally {
  fs.rmSync(fixtureRoot, { recursive: true, force: true })
}

// 3. Every committed page announces the feed exactly once.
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
console.log(`welcome feed link: ok (${checked} page(s), one feed link each, tree untouched${BAD ? '; BAD control bit' : ''})`)

/**
 * Guard for scripts/normalize-welcome-install.mjs.
 *
 * Every /welcome/ page except the install page itself must link the install
 * page **of its own language** — an English page pointing at the Arabic one
 * leaves the reader stranded — and the normalizer must be idempotent. WELCOME_INSTALL_BAD=1 skips the normalizer on a fixture page so
 * the check has a page without the link and must fail — that is how we know it
 * bites.
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const BAD = process.env.WELCOME_INSTALL_BAD === '1'
const ROOT = 'public/welcome'
const FIXTURE_DIR = path.join(ROOT, '__install-test')
const FIXTURE = path.join(FIXTURE_DIR, 'index.html')
const LINK_RE = /href="[^"]*install\/"/g

const failures = []
const page = `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><title>اختبار</title></head>
<body><main>fixture</main>
<footer><div class="wrap foot"><span>© Jessica</span><span><a href="../">الرئيسية</a></span></div></footer>
</body>
</html>
`

fs.rmSync(FIXTURE_DIR, { recursive: true, force: true })
fs.mkdirSync(FIXTURE_DIR, { recursive: true })
try {
  fs.writeFileSync(FIXTURE, page)
  if (!BAD) execFileSync('node', ['scripts/normalize-welcome-install.mjs'], { encoding: 'utf8' })
  const html = fs.readFileSync(FIXTURE, 'utf8')
  const n = (html.match(LINK_RE) || []).length
  if (n !== 1) failures.push(`fixture page: expected 1 install link, got ${n}`)

  // idempotent: a second run must not add a second link
  execFileSync('node', ['scripts/normalize-welcome-install.mjs'], { encoding: 'utf8' })
  const twice = (fs.readFileSync(FIXTURE, 'utf8').match(LINK_RE) || []).length
  if (twice !== 1) failures.push(`fixture page: a second run left ${twice} install link(s)`)
} finally {
  fs.rmSync(FIXTURE_DIR, { recursive: true, force: true })
}

// the real tree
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
  const dir = path.dirname(file)
  if (dir === path.join(ROOT, 'install') || dir === path.join(ROOT, 'en/install')) continue
  checked += 1
  const html = fs.readFileSync(file, 'utf8')
  const lang = /<html[^>]+lang=["']en["']/i.test(html) ? 'en' : 'ar'
  const want = path.normalize(path.join(ROOT, lang === 'en' ? 'en/install' : 'install'))
  const targets = [...html.matchAll(/href="([^"]*install\/)"/g)].map((m) =>
    path.normalize(path.join(path.dirname(file), m[1])).replace(/[\\/]+$/, ''),
  )
  // At least one correct link; a page may carry more (four pages already had
  // two before this change, and trimming those is someone else's content edit).
  if (!targets.includes(want)) failures.push(`${file}: no link to ${want} (has ${targets.length ? targets.join(', ') : 'none'})`)
}

if (failures.length) {
  console.error(failures.slice(0, 10).join('\n'))
  process.exit(1)
}
console.log(`welcome install link: ok (${checked} page(s), each links the install page${BAD ? '; BAD control bit' : ''})`)

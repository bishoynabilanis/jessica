// Guards the way a book shortcut can go wrong: a relative href that is right for
// a subject page but wrong for /watch/, so it climbs out of the project and 404s.
// Every rendered shortcut is resolved the way a browser resolves it, from the
// deployed /watch/ URL, and must land inside the project on a page that exists.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { runGenerator } from './lib/run-generator.mjs'

const BASE = 'https://bishoynabilanis.github.io/jessica'
const PAGE_URL = `${BASE}/watch/`

runGenerator('scripts/generate-watch.mjs')
const html = readFileSync('public/watch/index.html', 'utf8')

const shortcuts = [...html.matchAll(/<a class="book-shortcut"[^>]*href="([^"]+)"[^>]*>/g)].map((m) => m[1])
assert.ok(shortcuts.length > 0, 'the index should render at least one book shortcut')

for (const href of shortcuts) {
  const resolved = new URL(href, PAGE_URL)
  // 1. It must stay inside the project, not climb to the github.io root.
  assert.ok(
    resolved.pathname.startsWith('/jessica/'),
    `${href} resolves to ${resolved.href}, outside the project base /jessica/`,
  )
  // 2. It must be the subject page it claims to be, not just any in-project path.
  const m = resolved.pathname.match(/^\/jessica\/welcome\/grades\/([a-z0-9-]+)\/([a-z-]+)\/$/)
  assert.ok(m, `${href} resolves to ${resolved.pathname}, not a subject page`)
  const [, gradeSlug, subject] = m
  // 3. That page must exist in the built tree, so the deployed URL is a 200.
  const file = `public/welcome/grades/${gradeSlug}/${subject}/index.html`
  assert.ok(existsSync(file), `${href} points at ${file}, which does not exist`)
  // 4. The shortcut must name the same subject its own section labels.
  const row = html.match(new RegExp(`<a class="book-shortcut"[^>]*href="${href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`))
  assert.ok(row, `${href} not found`)
  assert.match(row[0], new RegExp(`data-book-subject="${subject}"`), `${href} subject mismatch`)
}

// One shortcut per (grade, subject) group, never one per row.
const groups = new Set(shortcuts)
assert.equal(groups.size, shortcuts.length, 'duplicate shortcut for the same group')
const rowsWithSubject = (html.match(/data-subject="/g) || []).length
assert.ok(shortcuts.length < rowsWithSubject, 'shortcuts should be fewer than the rows they cover')

console.log(`book shortcuts ok: ${shortcuts.length} shortcut(s) over ${rowsWithSubject} row(s), all resolving inside ${BASE}`)

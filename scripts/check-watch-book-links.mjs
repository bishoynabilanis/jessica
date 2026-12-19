// Link integrity for the book shortcuts on the generated /watch/ index.
//
// It reads the ALREADY generated output (no rebuild, no generator run) and
// resolves every rendered href the way a browser resolves it from the deployed
// page, because the failure this guards is a relative path that is right for one
// page depth and wrong for another: `../../` from /watch/ leaves the project and
// 404s.
//
// The expected set is derived from the same source the generator uses, so a
// group that disappears (zero rendered links while the source still has an
// eligible group) fails, and a future grade or subject needs no edit here.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { subjectDestination } from './subject-links.mjs'
import { subjectName } from './watch-labels.mjs'
import { VIDEOS } from './watch-videos-data.mjs'

const BASE = 'https://bishoynabilanis.github.io/jessica'
const INDEX = 'public/watch/index.html'

assert.ok(existsSync(INDEX), `${INDEX} is missing - run "npm run content" before this check`)
const html = readFileSync(INDEX, 'utf8')

// Every (grade, subject) the source says deserves a shortcut, with its page.
const expected = new Map()
for (const v of VIDEOS) {
  if (!subjectName(v)) continue
  const dest = subjectDestination(v.grade, v.subject)
  if (!dest) continue
  expected.set(`/jessica/welcome/grades/${dest.slug}/${dest.subject}/`, `${dest.slug}/${dest.subject}`)
}

const tags = [...html.matchAll(/<a class="book-shortcut"[^>]*>/g)].map((m) => m[0])
assert.equal(
  tags.length > 0,
  expected.size > 0,
  expected.size > 0
    ? `the source has ${expected.size} grade/subject group(s) but the index renders no book shortcut`
    : 'the index renders a book shortcut but the source has no eligible group',
)

const rendered = new Map()
for (const tag of tags) {
  const href = (tag.match(/href="([^"]+)"/) || [])[1]
  const subject = (tag.match(/data-book-subject="([^"]+)"/) || [])[1]
  assert.ok(href, `a book shortcut has no href: ${tag}`)
  assert.ok(subject, `a book shortcut has no data-book-subject: ${tag}`)
  const resolved = new URL(href, `${BASE}/watch/`)
  assert.ok(resolved.pathname.startsWith('/jessica/'), `${href} resolves to ${resolved.href}, outside the project base /jessica/`)
  const m = resolved.pathname.match(/^\/jessica\/welcome\/grades\/([a-z0-9-]+)\/([a-z-]+)\/$/)
  assert.ok(m, `${href} resolves to ${resolved.pathname}, not a subject page`)
  const [, gradeSlug, urlSubject] = m
  assert.equal(urlSubject, subject, `${href} links to ${urlSubject} but is labelled ${subject}`)
  const file = `public/welcome/grades/${gradeSlug}/${urlSubject}/index.html`
  assert.ok(existsSync(file), `${href} points at ${file}, which does not exist`)
  assert.ok(!rendered.has(resolved.pathname), `duplicate shortcut to ${resolved.pathname}`)
  rendered.set(resolved.pathname, `${gradeSlug}/${urlSubject}`)
}

const missing = [...expected.keys()].filter((p) => !rendered.has(p))
const extra = [...rendered.keys()].filter((p) => !expected.has(p))
assert.deepEqual(missing, [], `missing shortcut(s): ${missing.join(', ')}`)
assert.deepEqual(extra, [], `unexpected shortcut(s): ${extra.join(', ')}`)

console.log(`watch book links: ok (${rendered.size} shortcut(s) matching ${expected.size} source group(s), all resolving inside ${BASE})`)

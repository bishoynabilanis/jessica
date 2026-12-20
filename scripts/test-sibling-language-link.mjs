// Guards the link between the two language cuts of the same lesson page.
//
// A languages-track science lesson is published twice, once in Arabic and once
// in English, and each cut has its own page. Prev/next steps over lessons, not
// versions, and the only other link between the two cuts sat inside the summary
// as a YouTube URL — so a reader on one page had no way to reach the same lesson
// in the other language without leaving the site.
//
// The rule the generator applies: the line appears only when the sibling page
// really exists (its own entry in the same data, not held as unavailable), so a
// lesson published once renders nothing. This test re-derives the expected set
// from the data and checks both directions on the generated pages.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { VIDEOS } from './watch-videos-data.mjs'

const LINE = /<p class="sibling-lang"><a href="\.\.\/([^/"]+)\/">([^<]+)<\/a><\/p>/g
const AR_LABEL = 'النسخة الإنجليزية من الدرس'
const EN_LABEL = 'النسخة العربية من الدرس'

const langOf = (v) => (/-en$/.test(v.id) ? 'en' : 'ar')
const pageOf = (id) => `public/watch/${id}/index.html`

// Expected pairs, read from the same data the generator uses.
const expected = new Map()
for (const v of VIDEOS) {
  if (!Number.isInteger(v.unit) || !Number.isInteger(v.lesson)) continue
  const siblings = VIDEOS.filter(
    (x) =>
      x !== v &&
      !x.unavailable &&
      Number(x.grade) === Number(v.grade) &&
      String(x.subject) === String(v.subject) &&
      x.unit === v.unit &&
      x.lesson === v.lesson &&
      langOf(x) !== langOf(v),
  )
  if (!siblings.length) continue
  // Same preference the generator uses: the legacy row with no suffix wins.
  const sibling = siblings.find((x) => !/-en$|-ar$/.test(x.id)) || siblings[0]
  expected.set(v.id, { target: sibling.id, label: langOf(v) === 'en' ? EN_LABEL : AR_LABEL })
}
assert.ok(expected.size > 0, 'no two-language lesson found in the data - the pair set is empty')

const pages = fs
  .readdirSync('public/watch', { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
assert.ok(pages.length > 0, 'no generated watch pages found - run npm run content first')

const actual = new Map()
for (const id of pages) {
  const file = pageOf(id)
  if (!fs.existsSync(file)) continue
  const html = fs.readFileSync(file, 'utf8')
  const found = [...html.matchAll(LINE)]
  if (!found.length) continue
  assert.equal(found.length, 1, `${id}: the sibling line appears exactly once`)
  const [, target, label] = found[0]
  assert.ok(
    fs.existsSync(pageOf(target)),
    `${id}: sibling line points at ${target}, which has no page`,
  )
  actual.set(id, { target, label })
}

assert.deepEqual(
  [...actual.entries()].sort(),
  [...expected.entries()].sort(),
  'the sibling line appears on exactly the lessons that have two live versions',
)

// Both directions of a pair point at each other, and nothing else links across.
for (const [id, { target, label }] of actual) {
  const back = actual.get(target)
  assert.ok(back, `${id} links ${target}, but ${target} does not link back`)
  assert.equal(back.target, id, `${target} must link back to ${id}`)
  assert.notEqual(label, back.label, `${id} and ${target} must not carry the same label`)
}

// A lesson published once stays untouched: no line, and no dangling label text.
for (const id of ['p4-t1-sci-u1-l1', 'p4-t1-sci-u2-l1', 'p1-t1-u1-l1', 'p4-t1-sci-u4-l1']) {
  if (id === 'p4-t1-sci-u4-l1') continue // legacy Arabic cut of a real pair, covered above
  const file = pageOf(id)
  if (!fs.existsSync(file)) continue
  const html = fs.readFileSync(file, 'utf8')
  assert.ok(!html.includes('sibling-lang'), `${id}: a single-version lesson gets no sibling line`)
}

console.log(`test-sibling-language-link: ok (${actual.size} pages, ${actual.size / 2} pairs)`)

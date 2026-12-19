// Guards the two ways a subject link can go wrong: a missing subject must not
// be guessed into English, and an unsupported subject must not produce a link
// to a page that does not exist.
import assert from 'node:assert/strict'
import { subjectLink, subjectDestination, SUBJECT_AR, GRADE_SLUG } from './subject-links.mjs'
import { VIDEOS } from './watch-videos-data.mjs'

const BASE = 'https://bishoynabilanis.github.io/jessica'
const link = (v, gradeAr = 'الأول الإعدادي') => subjectLink(v, { base: BASE, gradeAr })

// 1. Supported subject with a real page: a link, and the label names that page.
assert.deepEqual(link({ grade: 7, subject: 'english' }), {
  url: `${BASE}/welcome/grades/prep-1/english/`,
  label: 'كتاب إنجليزي الأول الإعدادي وشرحه',
})
assert.equal(link({ grade: 4, subject: 'science' }, 'الرابع الابتدائي').url, `${BASE}/welcome/grades/primary-4/science/`)

// 2. Missing subject: no link. Never defaulted to English.
assert.equal(link({ grade: 7 }), null)
assert.equal(link({ grade: 7, subject: '' }), null)
assert.equal(link({ grade: 7, subject: null }), null)
assert.equal(link({ id: 'p4-t1-sci-u1-l1', grade: 4 }), null, 'an id segment is not a subject')

// 3. Unsupported subject: no link, even though the grade is fine.
assert.equal(link({ grade: 7, subject: 'german' }), null)
assert.equal(link({ grade: 7, subject: 'science-ish' }), null)
assert.equal(subjectDestination(7, 'German'), null)

// 4. Grade without a slug, and a supported subject with no page for that grade.
assert.equal(link({ grade: 12, subject: 'english' }), null)
assert.equal(subjectDestination(1, 'french'), null, 'primary-1 has no French subject page')
assert.equal(link({ grade: 1, subject: 'french' }), null)

// 5. Every shipped entry resolves to a real page, and every label is Arabic.
for (const v of VIDEOS) {
  assert.ok(Object.hasOwn(SUBJECT_AR, v.subject), `${v.id}: unsupported subject ${v.subject}`)
  assert.ok(GRADE_SLUG[v.grade], `${v.id}: unknown grade ${v.grade}`)
  const l = link(v, 'X')
  assert.ok(l && l.url.endsWith(`/${v.subject}/`), `${v.id}: no subject page for ${v.subject}`)
  assert.match(l.label, /^كتاب .+ وشرحه$/)
}

console.log(`test-subject-links: ok (${VIDEOS.length} entries, ${Object.keys(SUBJECT_AR).length} supported subjects)`)

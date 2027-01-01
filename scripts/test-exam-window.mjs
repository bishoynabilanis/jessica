#!/usr/bin/env node
// A date on /watch/ is a claim about the real exam timetable. Only one grade has
// a window the Ministry fixed for the whole country (الشهادة الإعدادية), so only
// that grade's section may print one, and it must be the same date its review
// article prints. A second exam line, a line on another grade, or a date that
// drifted from the article is a wrong claim reaching pupils a week before the
// exams — this guard is what makes that impossible to ship.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { runGenerator } from './lib/run-generator.mjs'

runGenerator('scripts/generate-watch.mjs')

const REVIEW_T1 = { 1: 'review-t1-primary-1', 7: 'review-t1-prep-1', 8: 'review-t1-prep-2', 9: 'review-t1-prep-3' }
const DATE = /(?:من\s+)?([٠-٩0-9]+)\s*(?:إلى|–|-)\s*([٠-٩0-9]+)\s*يناير\s*([٠-٩0-9]{4})/

const hub = readFileSync('public/watch/index.html', 'utf8')
// The grade-9 section runs from its heading to the next section or the end.
const start = hub.indexOf('<h2 id="grade-9"')
assert.ok(start > 0, 'the watch hub has no grade-9 section')
const rest = hub.slice(start)
const end = rest.indexOf('</section>')
const section = end > 0 ? rest.slice(0, end) : rest

const examLines = [...section.matchAll(/<p class="exam-line">([^<]*)<\/p>/g)].map((m) => m[1].trim())
assert.equal(examLines.length, 1, `grade-9 must print exactly one exam line, found ${examLines.length}`)
const watchDate = examLines[0].match(DATE)
assert.ok(watchDate, `the grade-9 exam line carries no readable date: ${examLines[0]}`)

// The same grade's review article is the page that already carried the date, and
// the two must never disagree.
const articlePath = `public/articles/${REVIEW_T1[9]}/index.html`
assert.ok(existsSync(articlePath), `${articlePath} is missing`)
const article = readFileSync(articlePath, 'utf8')
const articleLine = (article.match(/<p class="exam">([^<]*)<\/p>/) || [])[1]
assert.ok(articleLine, 'the prep-3 review article prints no exam line')
const articleDate = articleLine.match(DATE)
assert.ok(articleDate, `the prep-3 exam line carries no readable date: ${articleLine}`)
assert.deepEqual(
  watchDate.slice(1, 4),
  articleDate.slice(1, 4),
  `the watch line says ${watchDate[0]} and the article says ${articleDate[0]}`,
)

// No other grade may print a date: صفوف النقل are scheduled per governorate.
for (const [grade, slug] of Object.entries(REVIEW_T1)) {
  if (Number(grade) === 9) continue
  const path = `public/articles/${slug}/index.html`
  if (!existsSync(path)) continue
  const html = readFileSync(path, 'utf8')
  const line = (html.match(/<p class="exam">([^<]*)<\/p>/) || [])[1] || ''
  assert.ok(
    !/يناير\s*[٠-٩0-9]{4}/.test(line),
    `${slug} prints a date for صفوف النقل, which has no national window: ${line}`,
  )
}
// And no other page in the watch section may carry one.
for (const page of ['public/watch/index.html']) {
  const html = readFileSync(page, 'utf8')
  const all = [...html.matchAll(/class="exam-line"/g)].length
  assert.equal(all, 1, `${page} prints ${all} exam lines, expected only grade-9's`)
}

console.log(`exam window: ok (grade-9 ${watchDate[0]}, matches ${REVIEW_T1[9]}, no date on any other grade)`)

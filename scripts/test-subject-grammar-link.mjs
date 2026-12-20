// Guards the link from the Prep 1 English subject page to the grammar series.
//
// The series (24 videos, one page each) lived only behind a single link on
// /watch/, so the page where a Prep 1 English student starts could not reach it.
// The link belongs on that one page and nowhere else: the series is Prep 1
// English grammar, and a math page or a Prep 2 page pointing at it would promise
// content that is not that page's.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { PREP1_LEAVING } from './watch-grammar-data.mjs'

const HREF = 'href="../../../../watch/grammar/"'
const hub = 'public/watch/grammar/index.html'
assert.ok(fs.existsSync(hub), 'the grammar hub page must exist for the link to resolve')

function pages(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) pages(full, out)
    else if (entry.name === 'index.html') out.push(full)
  }
  return out
}

const all = pages('public/welcome')
assert.ok(all.length > 0, 'no generated welcome pages found - run npm run content first')

const carriers = all.filter((f) => fs.readFileSync(f, 'utf8').includes(HREF))
assert.deepEqual(
  carriers.map((f) => f.split(path.sep).join('/')),
  ['public/welcome/grades/prep-1/english/index.html'],
  'only the Prep 1 English subject page may link the grammar series',
)

const page = fs.readFileSync(carriers[0], 'utf8')
assert.equal(page.split(HREF).length - 1, 1, 'the link appears exactly once')
assert.match(page, /<h2>قواعد أولى إعدادي بالفيديو<\/h2>/, 'the link sits under its own heading')
// The count is read from the data, so a video added or removed cannot leave the
// page promising a number that is no longer true.
assert.ok(
  page.includes(`${PREP1_LEAVING.length} فيديو قواعد وشرح إضافي`),
  `the page must state the real count (${PREP1_LEAVING.length})`,
)

console.log(`test-subject-grammar-link: ok (one link, on Prep 1 English only, count ${PREP1_LEAVING.length})`)

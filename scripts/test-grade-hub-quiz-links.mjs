/**
 * Every article grade hub links its grade's quiz.
 *
 * The lesson pages reached their quiz since #427/#233, /learn/ since #237, and
 * the grade book pages always did. The six article grade hubs were the last
 * pages in that path with no link at all, so a reader browsing a grade's
 * articles never met the quiz.
 *
 * A hub whose grade has no quiz page names none.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const HUBS = {
  'public/articles/primary-1/index.html': 'primary-1',
  'public/articles/grade-4/index.html': 'primary-4',
  'public/articles/grade-5/index.html': 'primary-5',
  'public/articles/grade-7/index.html': 'prep-1',
  'public/articles/grade-8/index.html': 'prep-2',
  'public/articles/grade-9/index.html': 'prep-3',
}

let checked = 0
for (const [file, quiz] of Object.entries(HUBS)) {
  if (!existsSync(file)) continue
  if (!existsSync(`public/welcome/quiz/${quiz}/index.html`)) continue
  checked += 1
  const html = readFileSync(file, 'utf8')
  assert.ok(
    html.includes(`href="../../welcome/quiz/${quiz}/"`),
    `${file} does not link its grade quiz (../../welcome/quiz/${quiz}/)`,
  )
}
assert.ok(checked > 0, 'no grade hub with an existing quiz page was found')
console.log(`grade hub quiz links: ${checked} grade hub(s) link their quiz`)

/**
 * A /learn/ page links to its grade's quick quiz whenever that quiz exists.
 *
 * The lesson pages already link their grade quiz (#427, #233). The two ordered
 * lesson hubs were the last pages in the lesson -> quiz path without it, so a
 * reader who started from /learn/ had no way into the quiz.
 *
 * The quiz map mirrors QUIZ in scripts/learn/build_learn.py; a grade missing
 * from it has no quiz page, and its hub names none.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const QUIZ = { 5: 'primary-5', 9: 'prep-3' }
const ROOT = 'public/learn'
const problems = []
let checked = 0

for (const entry of readdirSync(ROOT, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue
  const file = join(ROOT, entry.name, 'index.html')
  if (!existsSync(file)) continue
  const html = readFileSync(file, 'utf8')
  const grade = html.match(/articles\/grade-(\d+)\//)
  if (!grade) {
    problems.push(`${entry.name}: no grade link found, so its quiz cannot be resolved`)
    continue
  }
  const slug = QUIZ[Number(grade[1])]
  if (!slug) continue
  if (!existsSync(join('public/welcome/quiz', slug, 'index.html'))) continue
  checked += 1
  if (!html.includes(`../../welcome/quiz/${slug}/`)) {
    problems.push(`${entry.name}: missing the link to the ${slug} quiz`)
  }
}

if (checked === 0) problems.push('no /learn/ page with an existing quiz page was found')
if (problems.length) {
  console.error(`learn quiz links: ${problems.length} problem(s)`)
  for (const p of problems.slice(0, 20)) console.error('  ' + p)
  process.exit(1)
}
console.log(`learn quiz links: ${checked} learn page(s) link their grade quiz`)

/**
 * A quiz link names its subject.
 *
 * The grade quizzes are maths quizzes. On an English lesson page a child reads
 * "جرّب اختبار رياضيات ..." as a quiz about the lesson and lands on arithmetic.
 *
 * Two rules, both proven by this file:
 *  - No lesson article page and no lesson video page carries the maths quiz CTA
 *    at all (main, 2026-12-30). The quiz index lists every grade instead.
 *  - Where a quiz link does survive (the article grade hubs and the /learn/
 *    hubs), its text names رياضيات.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOTS = ['public/articles', 'public/learn', 'public/watch']
const LINK = /<a href="[^"]*welcome\/quiz\/[^"]*">([^<]*)<\/a>/g
const problems = []
let links = 0

for (const root of ROOTS) {
  if (!existsSync(root)) continue
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const file = join(root, entry.name, 'index.html')
    if (!entry.isDirectory() || !existsSync(file)) continue
    for (const [, text] of readFileSync(file, 'utf8').matchAll(LINK)) {
      links += 1
      if (!text.includes('رياضيات')) {
        problems.push(`${root}/${entry.name}: quiz link text does not name the subject: ${text.trim()}`)
      }
    }
  }
}

// Rule 1: lesson pages (everything under public/articles except the grade hubs)
// and every video page carry no maths quiz CTA.
const NO_QUIZ_ROOTS = ['public/articles', 'public/watch']
let stray = 0
for (const root of NO_QUIZ_ROOTS) {
  if (!existsSync(root)) continue
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue
    // the article grade hubs (grade-4/5/7/8/9 and primary-1) keep their quiz link
    if (root === 'public/articles' && (entry.name.startsWith('grade-') || entry.name === 'primary-1')) continue
    const file = join(root, entry.name, 'index.html')
    if (!existsSync(file)) continue
    const hits = [...readFileSync(file, 'utf8').matchAll(LINK)]
    if (!hits.length) continue
    stray += hits.length
    problems.push(`${root}/${entry.name}: a maths quiz link is back on a lesson page`)
  }
}

if (links === 0) problems.push('no quiz links were found')
if (problems.length) {
  console.error(`quiz link subject: ${problems.length} problem(s) in ${links} link(s)`)
  for (const p of problems.slice(0, 10)) console.error('  ' + p)
  process.exit(1)
}
console.log(`quiz link subject: ${links} quiz link(s) name رياضيات; ${stray} on lesson/video pages (expected 0)`)

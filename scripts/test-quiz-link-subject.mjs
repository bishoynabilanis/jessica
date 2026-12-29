/**
 * A quiz link names its subject.
 *
 * The grade quizzes are maths quizzes, but the link text only said "quick
 * quiz". On an English lesson page a child reads that as an English quiz and
 * lands on arithmetic. Every quiz link on a lesson article, a /learn/ hub or a
 * lesson video page must say رياضيات.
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

if (links === 0) problems.push('no quiz links were found')
if (problems.length) {
  console.error(`quiz link subject: ${problems.length} problem(s) in ${links} link(s)`)
  for (const p of problems.slice(0, 10)) console.error('  ' + p)
  process.exit(1)
}
console.log(`quiz link subject: ${links} quiz link(s) name رياضيات`)

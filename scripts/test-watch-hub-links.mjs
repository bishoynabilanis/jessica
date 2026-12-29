/**
 * The /watch/ hub links the other three hubs.
 *
 * /watch/ is the biggest page on the site and the only hub that pointed
 * nowhere else: it linked 141 individual articles but not the articles hub,
 * not the ordered /learn/ guides and not the quizzes. A reader who landed
 * there from a video had no route into the rest of the site.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const FILE = 'public/watch/index.html'
const EXPECTED = [
  ['../articles/', 'articles hub'],
  ['../learn/', 'ordered guides'],
  ['../welcome/quiz/', 'quizzes'],
]

assert.ok(existsSync(FILE), `${FILE} is missing`)
const html = readFileSync(FILE, 'utf8')
for (const [href, label] of EXPECTED) {
  assert.ok(html.includes(`href="${href}"`), `the watch hub does not link the ${label} (${href})`)
}
console.log(`watch hub links: ${EXPECTED.length} hub links present`)

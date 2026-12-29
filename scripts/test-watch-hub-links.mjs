/**
 * The /watch/ hub links the other three hubs.
 *
 * /watch/ is the biggest page on the site and the only hub that pointed
 * nowhere else: it linked 141 individual articles but not the articles hub,
 * not the ordered /learn/ guides and not the quizzes. A reader who landed
 * there from a video had no route into the rest of the site.
 *
 * Each href is resolved against the page's own directory, so a link that is
 * present in the markup but points at a missing file fails (#437).
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { assertHrefResolves, assertPageLinksResolve } from './lib/link-targets.mjs'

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
  assert.ok(assertHrefResolves(FILE, href, label))
}
const checked = assertPageLinksResolve(FILE)
console.log(`watch hub links: ${EXPECTED.length} hub links present, ${checked} local links resolve`)

/**
 * /learn/ reaches every grade that has written explanations.
 *
 * The page promises «شروحات مجانية لكل صف وترم» and listed two ordered
 * collections, while six grades have written explanations on /articles/. A
 * parent of رابعة ابتدائي opened /learn/ and found no route to their child's
 * lessons at all. The four grades without an ordered collection now have a
 * «باقي الصفوف» line; the two that have one keep their collection link.
 *
 * Every href is resolved against /learn/'s own directory, so a link that is
 * present in the markup but points at a missing file fails.
 */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { assertHrefResolves } from './lib/link-targets.mjs'

const PAGE = 'public/learn/index.html'
// Grades whose ordered collection lives on /learn/ itself; every other grade is
// reached through its /articles/ grade hub.
const COLLECTION = { 'grade-5': 'prim5-english-t1/', 'grade-9': 'prep3-english-t1/' }

const hubs = readdirSync('public/articles', { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^(grade-\d+|primary-\d+)$/.test(d.name))
  .map((d) => d.name)
  .sort()

assert.ok(hubs.length >= 6, `expected at least 6 grade hubs under public/articles/, found ${hubs.length}`)

const html = readFileSync(PAGE, 'utf8')
const missing = []
for (const hub of hubs) {
  const href = COLLECTION[hub] ?? `../articles/${hub}/`
  if (!html.includes(`href="${href}"`)) {
    missing.push(`${hub} -> ${href}`)
    continue
  }
  assert.ok(assertHrefResolves(PAGE, href, `${hub} written explanations`))
}

assert.deepEqual(
  missing,
  [],
  `/learn/ does not reach ${missing.length} grade(s) that have written explanations: ${missing.join(', ')}`,
)
console.log(`learn grade hubs: ${hubs.length} grades reachable from /learn/`)

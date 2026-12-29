/**
 * The article hubs reach the ordered guides on /learn/.
 *
 * /learn/ links every grade hub, but the reverse did not exist: a reader who
 * landed on /articles/grade-9/ from search had no route to /learn/ or to the
 * 39-lesson ordered guide for that grade. Each grade hub now carries one line —
 * to its own collection where one exists, to /learn/ otherwise — and so does the
 * /articles/ hub.
 *
 * Every href is resolved against the page's own directory, so a link that is
 * present in the markup but points at a missing file fails.
 */
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { linkTarget } from './lib/link-targets.mjs'

const PAGES = [
  'public/articles/index.html',
  ...readdirSync('public/articles', { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^(grade-\d+|primary-\d+)$/.test(d.name))
    .map((d) => `public/articles/${d.name}/index.html`)
    .sort(),
]

assert.ok(PAGES.length >= 7, `expected /articles/ plus at least 6 grade hubs, found ${PAGES.length} pages`)

const problems = []
for (const page of PAGES) {
  const html = readFileSync(page, 'utf8')
  const learnHrefs = [...html.matchAll(/href="([^"]*learn[^"]*)"/g)].map((m) => m[1])
  if (learnHrefs.length === 0) {
    problems.push(`${page} links nothing on /learn/`)
    continue
  }
  const resolved = learnHrefs.map((href) => linkTarget(page, href)).filter(Boolean)
  if (resolved.length === 0) {
    problems.push(`${page} has only non-local /learn/ hrefs: ${learnHrefs.join(', ')}`)
    continue
  }
  if (!resolved.some((target) => target.endsWith('/index.html'))) {
    problems.push(`${page}: no /learn/ href resolves to a page (${resolved.join(', ')})`)
    continue
  }
  for (const target of resolved) {
    if (!target.endsWith('/index.html')) continue
    try {
      readFileSync(target)
    } catch {
      problems.push(`${page}: /learn/ href resolves to a missing file ${target}`)
    }
  }
}

assert.deepEqual(problems, [], problems.join('; '))
/*
 * The destination, not only the presence: a grade that has its own ordered
 * collection must link that collection, and every other hub must link the
 * /learn/ index. A hub that links the wrong collection still resolves, so the
 * check above would pass it — this is the check that catches it.
 */
/* Mirrors LEARN_COLLECTION in scripts/articles/build_articles.py: a new /learn/ collection
   has to be added here too, or this test keeps passing while the hub links the wrong page. */
const COLLECTION = { 'grade-5': 'prim5-english-t1', 'grade-9': 'prep3-english-t1' }
const wrongDestination = []
for (const page of PAGES) {
  const html = readFileSync(page, 'utf8')
  const targets = [...html.matchAll(/href="([^"]*learn[^"]*)"/g)]
    .map((m) => linkTarget(page, m[1]))
    .filter((t) => t && t.endsWith('/index.html'))
  const name = page.match(/articles\/(grade-\d+|primary-\d+)\/index\.html$/)?.[1]
  const want = COLLECTION[name]
  if (want) {
    if (!targets.some((t) => t.endsWith(`/learn/${want}/index.html`))) {
      wrongDestination.push(`${page} should link /learn/${want}/ but links ${targets.join(', ') || 'nothing'}`)
    }
    continue
  }
  const toCollection = targets.filter((t) => /\/learn\/[^/]+\/index\.html$/.test(t))
  if (toCollection.length) {
    wrongDestination.push(`${page} has no ordered collection of its own but links one: ${toCollection.join(', ')}`)
  }
  if (!targets.some((t) => t.endsWith('/learn/index.html'))) {
    wrongDestination.push(`${page} should link the /learn/ index but links ${targets.join(', ') || 'nothing'}`)
  }
}

assert.deepEqual(wrongDestination, [], wrongDestination.join('; '))

console.log(`article hub learn links: ${PAGES.length} hubs reach /learn/, each at its own destination`)

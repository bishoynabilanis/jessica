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
console.log(`article hub learn links: ${PAGES.length} hubs reach /learn/`)

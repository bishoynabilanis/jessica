/**
 * The /watch/ hub links the other three hubs, and the blog.
 *
 * /watch/ is the biggest page on the site and the only hub that pointed
 * nowhere else: it linked 141 individual articles but not the articles hub,
 * not the ordered /learn/ guides and not the quizzes. A reader who landed
 * there from a video had no route into the rest of the site.
 *
 * The blog line rides in the same p.hub-links paragraph (IDEA 288), so the
 * paragraph is counted as well: four links, one of them the blog with its exact
 * text. A dropped or duplicated line fails here, not in a reader's browser.
 *
 * Each internal href is resolved against the page's own directory, so a link
 * that is present in the markup but points at a missing file fails (#437).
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

const BLOG_HREF = 'https://jessica-edu-eg.blogspot.com/'
const BLOG_TEXT = 'كل درس مكتوب على المدونة ←'
const hubLine = (html.match(/<p class="hub-links">([\s\S]*?)<\/p>/) || [, ''])[1]
const anchors = [...hubLine.matchAll(/<a href="([^"]+)">([^<]*)<\/a>/g)].map((m) => [m[1], m[2]])
assert.equal(anchors.length, 4, `p.hub-links carries ${anchors.length} link(s), expected 4`)
assert.ok(
  anchors.some(([href, text]) => href === BLOG_HREF && text === BLOG_TEXT),
  `p.hub-links does not carry the blog line (${BLOG_HREF} / ${BLOG_TEXT})`,
)
console.log(`watch hub links: ${EXPECTED.length} hub links present, blog line in p.hub-links, ${checked} local links resolve`)

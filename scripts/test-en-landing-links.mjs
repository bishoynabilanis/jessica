/**
 * The English landing page reaches the written explanations and the free guides.
 *
 * /welcome/en/ is where an English-medium parent starts. It linked the grade
 * books, the videos and the quiz, but neither /articles/ nor /learn/, while the
 * Arabic landing page reaches both, so that reader could not get to the written
 * lesson explanations at all.
 *
 * The links have to be where a phone can see them: the header `.nav-links` list
 * is hidden under 1200px with no menu alternative, so the page needs the same
 * pattern the Arabic page uses — an articles card inside the features grid and a
 * learn link in the footer — and each href has to resolve from this page's own
 * directory (`../../articles/`, not `../articles/`).
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { assertHrefResolves, assertPageLinksResolve } from './lib/link-targets.mjs'

const PAGE = 'public/welcome/en/index.html'
const ARTICLES = '../../articles/'
const LEARN = '../../learn/'

assert.ok(existsSync(PAGE), `${PAGE} is missing`)
const html = readFileSync(PAGE, 'utf8')

// Mobile-visible card in the "Everything you need in one place" grid.
const grid = html.slice(html.indexOf('<section id="features">'), html.indexOf('</section>', html.indexOf('<section id="features">')))
assert.ok(grid.includes(`class="card card-link" href="${ARTICLES}"`), `/welcome/en/ has no articles card in the features grid (${ARTICLES})`)
assert.ok(assertHrefResolves(PAGE, ARTICLES, 'written explanations card'))

// Footer link, the same slot the Arabic page uses for /learn/.
const foot = html.slice(html.indexOf('<footer>'), html.indexOf('</footer>'))
assert.ok(foot.includes(`href="${LEARN}"`), `/welcome/en/ has no free-guides link in the footer (${LEARN})`)
assert.ok(assertHrefResolves(PAGE, LEARN, 'free explanations footer link'))

// No other local link on the page may point at a file that does not exist.
const checked = assertPageLinksResolve(PAGE)

console.log(`en landing links: articles card and free-guides footer link present, ${checked} local links resolve`)

// Guards the parents' FAQ page: /welcome/faq/
//
// Three things can go wrong on a page like this and none of them shows up by
// looking at the site: the page stops being generated, the FAQPage schema drifts
// from the questions a reader sees, or a link inside an answer points at a page
// that moved. Each is checked here against the built files, so a change to the
// generator, the sitemap list or the home page fails CI instead of shipping.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const BASE = 'https://bishoynabilanis.github.io/jessica'
const PAGE = 'public/welcome/faq/index.html'
const URL_ = `${BASE}/welcome/faq/`

assert.ok(fs.existsSync(PAGE), `${PAGE} missing - run npm run content first`)
const html = fs.readFileSync(PAGE, 'utf8')

// 1. The page itself.
assert.match(html, /<html lang="ar" dir="rtl">/, 'the page is Arabic and RTL like the rest of the site')
assert.match(html, new RegExp(`<link rel="canonical" href="${URL_}">`), 'canonical points at the FAQ URL')
assert.match(html, /<title>[^<]*أسئلة الأهل[^<]*<\/title>/, 'the title names the page')
assert.match(html, /<meta name="description" content="[^"]{60,}">/, 'the description is real text, not a stub')

// 2. Every question is visible, and the schema says the same thing.
const details = [...html.matchAll(/<details(?:\s+id="[^"]*")?>\s*<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => ({
  q: m[1].replace(/<[^>]+>/g, '').trim(),
  a: m[2].replace(/<[^>]+>/g, '').trim(),
}))
assert.ok(details.length >= 10, `at least 10 parent questions (found ${details.length})`)
assert.equal(new Set(details.map((d) => d.q)).size, details.length, 'no question is asked twice')
for (const d of details) {
  assert.ok(d.q.endsWith('؟') || d.q.endsWith('?'), `question reads as a question: ${d.q}`)
  assert.ok(d.a.length >= 60, `answer is a real answer, not a stub: ${d.q}`)
}

const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])
const graph = ld['@graph'] ?? [ld]
const faqPage = graph.find((node) => node['@type'] === 'FAQPage')
assert.ok(faqPage, 'the page carries FAQPage schema')
assert.equal(faqPage.mainEntity.length, details.length, 'one schema Question per visible question')
assert.deepEqual(
  faqPage.mainEntity.map((q) => q.name),
  details.map((d) => d.q),
  'schema questions and visible questions are the same, in the same order',
)
for (const q of faqPage.mainEntity) {
  assert.equal(q['@type'], 'Question')
  assert.equal(q.acceptedAnswer['@type'], 'Answer')
  assert.ok(q.acceptedAnswer.text.length >= 60, `schema answer is not empty: ${q.name}`)
}
assert.ok(graph.some((node) => node['@type'] === 'BreadcrumbList'), 'the page carries its breadcrumb')

// 3. Internal links resolve: an answer that points at a moved page is worse
// than no link at all.
const hrefs = [...html.matchAll(/href="([^"]+)"/g)]
  .map((m) => m[1])
  .filter((href) => !/^(https?:|mailto:|#)/.test(href))
for (const href of new Set(hrefs)) {
  const target = path.join('public/welcome/faq', href)
  const candidates = [target, path.join(target, 'index.html')]
  assert.ok(
    candidates.some((file) => fs.existsSync(file)),
    `internal link resolves: ${href}`,
  )
}

// 4. The home page and the sitemaps carry it, so a reader and a crawler both
// find the page without knowing its URL.
const home = fs.readFileSync('public/welcome/index.html', 'utf8')
assert.ok(home.includes('href="./faq/"'), 'the home page links the FAQ page')
assert.ok(
  home.includes('<a href="#faq">') && home.split('href="./faq/"').length - 1 >= 2,
  'the FAQ is linked from the nav and from the home FAQ section, not only one of them',
)

// Both site maps are rebuilt by `npm run content` before this runs in CI, and the
// committed copies are older than that build, so the list that owns the URLs is
// what gets checked here: the page must be in it or the next build drops it.
const seoSource = fs.readFileSync('scripts/generate-seo.mjs', 'utf8')
assert.ok(seoSource.includes('`${BASE}/welcome/faq/`'), 'the XML sitemap list carries the FAQ URL')
const humanSource = fs.readFileSync('scripts/generate-html-sitemap.mjs', 'utf8')
assert.ok(
  humanSource.includes('`${BASE}/welcome/faq/`'),
  'the HTML site map list carries the FAQ URL',
)

console.log(`test-faq-page: ok (${details.length} questions, schema in step, links resolve, linked from home + sitemaps)`)

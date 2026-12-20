// Keeps the two parents' FAQ pages in step: /welcome/faq/ (Arabic) and
// /welcome/en/faq/ (English) are generated from one data set, and this test
// fails if an id, a question or an answer is missing from either page — or if
// a privacy answer loses the version-qualified sentence in either locale.
import assert from 'node:assert/strict'
import fs from 'node:fs'

const PAGES = {
  ar: 'public/welcome/faq/index.html',
  en: 'public/welcome/en/faq/index.html',
}

const PRIVACY_IDS = ['ads-tracking', 'device-data']
const PRIVACY_PHRASES = {
  ar: ['مبتبعتش بلاغات أخطاء', 'النسخ الأقدم ممكن تبقى لسه بتبعت'],
  en: ['sends no crash reports', 'older versions may still send'],
}

function read(file) {
  const html = fs.readFileSync(file, 'utf8')
  const items = [...html.matchAll(/<details\s+id="([^"]+)">\s*<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map(
    (m) => ({ id: m[1], q: m[2], a: m[3] }),
  )
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)
  assert.ok(ld, `${file}: JSON-LD block present`)
  const graph = JSON.parse(ld[1])['@graph']
  const faq = graph.find((n) => n['@type'] === 'FAQPage')
  assert.ok(faq, `${file}: FAQPage schema present`)
  const breadcrumb = graph.find((n) => n['@type'] === 'BreadcrumbList')
  assert.ok(breadcrumb, `${file}: BreadcrumbList present`)
  return { html, items, faq }
}

const ar = read(PAGES.ar)
const en = read(PAGES.en)

// 1. Same questions, same order, stable ids in both locales.
assert.ok(ar.items.length >= 10, `Arabic page has the questions (${ar.items.length})`)
assert.equal(en.items.length, ar.items.length, 'both locales ask the same number of questions')
assert.deepEqual(
  en.items.map((i) => i.id),
  ar.items.map((i) => i.id),
  'both locales use the same ids in the same order',
)
for (const locale of [ar, en]) {
  assert.equal(new Set(locale.items.map((i) => i.id)).size, locale.items.length, 'ids are unique on the page')
  for (const item of locale.items) {
    assert.ok(item.q.trim(), `id ${item.id}: question text present`)
    assert.ok(item.a.trim(), `id ${item.id}: answer text present`)
  }
}

// 2. The schema mirrors the visible page, question by question.
for (const [name, locale] of Object.entries({ ar, en })) {
  assert.equal(locale.faq.mainEntity.length, locale.items.length, `${name}: one schema Question per visible question`)
  assert.deepEqual(
    locale.faq.mainEntity.map((q) => q.name),
    locale.items.map((i) => i.q),
    `${name}: schema questions match the visible ones in order`,
  )
}

// 3. The privacy answers keep the version-qualified sentence in both locales,
//    visibly and in the schema.
for (const [name, locale] of Object.entries({ ar, en })) {
  for (const id of PRIVACY_IDS) {
    const item = locale.items.find((i) => i.id === id)
    assert.ok(item, `${name}: ${id} present`)
    for (const phrase of PRIVACY_PHRASES[name]) {
      assert.ok(item.a.includes(phrase), `${name}: ${id} keeps "${phrase}"`)
      const schemaAnswer = locale.faq.mainEntity.find((q) => q.name === item.q)?.acceptedAnswer?.text ?? ''
      assert.ok(schemaAnswer.includes(phrase), `${name}: ${id} schema answer keeps "${phrase}"`)
    }
  }
}

// 4. Each page points at the other.
for (const [name, locale] of Object.entries({ ar, en })) {
  for (const lang of ['ar', 'en', 'x-default']) {
    assert.ok(locale.html.includes(`hreflang="${lang}"`), `${name}: hreflang ${lang}`)
  }
  assert.ok(
    locale.html.includes('/welcome/faq/') && locale.html.includes('/welcome/en/faq/'),
    `${name}: links both locales`,
  )
}

console.log(
  `test-faq-parity: ok (${ar.items.length} ids identical in ar and en, schema in step, privacy sentences in both)`,
)

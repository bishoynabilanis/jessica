// Regression guard for the two structured surfaces that do not show on the page:
// the breadcrumb JSON-LD and the video sitemap. Both used to print
// «الوحدة undefined» for a review lesson, because they read video.unit directly.
//
// It renders the site with two synthetic review entries (one writing its number
// in Arabic-Indic digits), asserts on the real output files, then restores the
// data file and regenerates so the tree is left exactly as it was.
import { execFileSync } from 'node:child_process'
import { copyFileSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
import { readSitemapXml } from './sitemap-files.mjs'
import { runGenerator } from './lib/run-generator.mjs'

const DATA = 'scripts/watch-videos-data.mjs'
const BACKUP = '/tmp/watch-videos-data.review-render.bak'
const IDS = ['zz-review-latin', 'zz-review-arabic', 'zz-review-labelonly']

function build() {
  runGenerator('scripts/generate-watch.mjs')
}

const original = readFileSync(DATA, 'utf8')
copyFileSync(DATA, BACKUP)
try {
  const entries = `  {
    id: "${IDS[0]}",
    youtubeId: "pz8TtSasPkc",
    subject: "english",
    label: "مراجعة إنجليزي",
    grade: 7,
    review: 1,
    lesson: 1,
    titleAr: "مراجعة 1 - الدرس الأول",
    summaryAr: "مراجعة الوحدة الأولى للصف الأول الإعدادي: أسئلة على الكلمات والقواعد مع إجاباتها في نهاية الفيديو.",
    uploadDate: "2026-12-19T00:00:00+00:00",
  },
  {
    id: "${IDS[1]}",
    youtubeId: "FjIS54FA0OM",
    subject: "english",
    label: "مراجعة إنجليزي",
    grade: 7,
    review: 2,
    titleAr: "مراجعة ٢: الدرس التاني",
    summaryAr: "مراجعة الوحدة التانية للصف الأول الإعدادي: تدريبات على الأزمنة والمفردات مع شرح كل إجابة خطوة بخطوة.",
    uploadDate: "2026-12-19T00:00:00+00:00",
  },
  {
    // A title that is only its review label must not be repeated in the heading,
    // and the entry has no lesson, so no part attribute may be emitted.
    id: "${IDS[2]}",
    youtubeId: "pz8TtSasPkc",
    subject: "english",
    label: "مراجعة إنجليزي",
    grade: 7,
    review: 3,
    titleAr: "مراجعة ٣",
    summaryAr: "مراجعة الوحدة التالتة للصف الأول الإعدادي: أسئلة تجميع على دروس الوحدة قبل الامتحان بإجابات كاملة.",
    uploadDate: "2026-12-19T00:00:00+00:00",
  },
`
  const i = original.lastIndexOf('];')
  writeFileSync(DATA, original.slice(0, i) + entries + original.slice(i))
  build()

  const page = readFileSync(`public/watch/${IDS[0]}/index.html`, 'utf8')
  const page2 = readFileSync(`public/watch/${IDS[1]}/index.html`, 'utf8')
  const sitemap = readSitemapXml()

  for (const [name, html] of [[IDS[0], page], [IDS[1], page2]]) {
    assert.ok(!/undefined/.test(html), `${name}: page contains "undefined"`)
    assert.ok(!/\bnull\b/.test(html), `${name}: page contains "null"`)
    const breadcrumb = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)
      .map((b) => b.replace(/<script[^>]*>|<\/script>/g, ''))
      .find((b) => b.includes('BreadcrumbList')))
    const names = breadcrumb.itemListElement.map((x) => x.name)
    assert.ok(names.some((n) => /^مراجعة [12]/.test(n)), `${name}: breadcrumb has no review label: ${names.join(' | ')}`)
    assert.ok(names.every((n) => !n.includes('undefined')), `${name}: breadcrumb ${names.join(' | ')}`)
  }
  // The title prefix is stripped in both digit forms, so no heading repeats it.
  assert.match(page, /مراجعة إنجليزي \| الأول الإعدادي \| مراجعة 1 \| الدرس الأول/)
  assert.match(page2, /مراجعة إنجليزي \| الأول الإعدادي \| مراجعة 2 \| الدرس التاني/)

  const page3 = readFileSync(`public/watch/${IDS[2]}/index.html`, 'utf8')
  const index = readFileSync('public/watch/index.html', 'utf8')
  const sitemap3 = sitemap.slice(sitemap.indexOf(`/watch/${IDS[2]}/`))

  // Label-only review: one consistent nonempty composition everywhere, no blank segment.
  const h1 = page3.match(/<h1[^>]*>([^<]*)<\/h1>/)[1]
  assert.equal(h1, 'مراجعة إنجليزي | الأول الإعدادي | مراجعة 3', `h1: ${h1}`)
  const docTitle = page3.match(/<title>([^<]*)<\/title>/)[1]
  assert.equal(docTitle, 'مراجعة إنجليزي | الأول الإعدادي | مراجعة 3 - Jessica', `title: ${docTitle}`)
  const og = page3.match(/property="og:title" content="([^"]*)"/)[1]
  assert.equal(og, 'شرح مراجعة 3 | الأول الإعدادي', `og:title: ${og}`)
  const iframeTitle = page3.match(/<iframe[^>]*title="([^"]*)"/)[1]
  assert.ok(iframeTitle.trim() !== '' && iframeTitle !== 'undefined', `iframe title: "${iframeTitle}"`)

  for (const [name, text] of [['h1', h1], ['title', docTitle], ['og', og], ['iframe', iframeTitle]]) {
    assert.ok(!/\|\s*\||\|\s*-|·\s*$|^\s*·/.test(text), `${name} has an empty segment: "${text}"`)
  }
  const ld = page3.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)
    .map((b) => b.replace(/<script[^>]*>|<\/script>/g, ''))
  for (const block of ld) {
    assert.ok(!/\|\s*\||"name":\s*"[^"]*\|\s*"/.test(block), `structured data has an empty segment: ${block.slice(0, 120)}`)
    assert.ok(!/"name":\s*"\s*"/.test(block), 'structured data has an empty name')
  }
  const crumb = JSON.parse(ld.find((b) => b.includes('BreadcrumbList')))
  for (const item of crumb.itemListElement) {
    assert.ok(item.name.trim() !== '' && !item.name.endsWith('·') && !/\|\s*$/.test(item.name), `breadcrumb: "${item.name}"`)
  }
  const sitemapTitle3 = sitemap3.match(/<video:title>([^<]*)<\/video:title>/)[1]
  assert.equal(sitemapTitle3, 'مراجعة إنجليزي | الأول الإعدادي | مراجعة 3', `sitemap title: ${sitemapTitle3}`)

  // The index row carries no part attribute at all when the entry has no lesson.
  const row = index.slice(index.indexOf(`data-slug="${IDS[2]}"`) - 400, index.indexOf(`data-slug="${IDS[2]}"`) + 400)
  const rowTag = row.match(/<li[^>]*data-slug="zz-review-labelonly"[^>]*>/)[0]
  assert.ok(!/data-part/.test(rowTag), `index row still has a part attribute: ${rowTag}`)
  assert.ok(!/·\s*<\/a>|>\s*·/.test(index.slice(index.indexOf(IDS[2]) - 200, index.indexOf(IDS[2]) + 200)), 'index row text has an empty segment')

  for (const id of IDS) {
    assert.ok(!new RegExp(`data-slug="${id}"[^>]*data-part="(undefined|null|)"`).test(index), `${id}: bad part attribute`)
  }

  for (const id of IDS) {
    const block = sitemap.slice(sitemap.indexOf(`/watch/${id}/`))
    const title = block.match(/<video:title>([^<]*)<\/video:title>/)[1]
    assert.ok(!title.includes('undefined'), `${id}: sitemap video:title "${title}"`)
    assert.match(title, /مراجعة [123]/, `${id}: sitemap video:title "${title}"`)
    assert.ok(!title.endsWith('| ') && !title.endsWith('|'), `${id}: sitemap video:title has an empty segment: "${title}"`)
    const pub = block.match(/<video:publication_date>([^<]*)<\/video:publication_date>/)
    assert.ok(pub && !pub[1].includes('undefined'), `${id}: sitemap publication_date`)
  }
  console.log('test-review-render: ok (breadcrumb + sitemap, both digit forms, missing lesson)')
} finally {
  writeFileSync(DATA, original)
  for (const id of IDS) rmSync(`public/watch/${id}`, { recursive: true, force: true })
  build()
  if (existsSync(BACKUP)) rmSync(BACKUP)
}

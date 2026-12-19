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

const DATA = 'scripts/watch-videos-data.mjs'
const BACKUP = '/tmp/watch-videos-data.review-render.bak'
const IDS = ['zz-review-latin', 'zz-review-arabic', 'zz-review-labelonly']

function build() {
  execFileSync('node', ['scripts/generate-watch.mjs'], { stdio: 'pipe' })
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
    summaryAr: "اختبار.",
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
    summaryAr: "اختبار.",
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
    summaryAr: "اختبار.",
    uploadDate: "2026-12-19T00:00:00+00:00",
  },
`
  const i = original.lastIndexOf('];')
  writeFileSync(DATA, original.slice(0, i) + entries + original.slice(i))
  build()

  const page = readFileSync(`public/watch/${IDS[0]}/index.html`, 'utf8')
  const page2 = readFileSync(`public/watch/${IDS[1]}/index.html`, 'utf8')
  const sitemap = readFileSync('public/sitemap.xml', 'utf8')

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
  const h1 = page3.match(/<h1[^>]*>([^<]*)<\/h1>/)[1]
  assert.equal(h1, 'مراجعة إنجليزي | الأول الإعدادي | مراجعة 3', `label-only title heading: ${h1}`)
  assert.ok(!/\|\s*\|/.test(h1) && !h1.endsWith('|'), `label-only title heading has an empty segment: ${h1}`)

  const index = readFileSync('public/watch/index.html', 'utf8')
  assert.ok(!/data-part="undefined"/.test(index), 'index emits data-part="undefined" for a missing lesson')
  assert.ok(!/data-part="null"/.test(index), 'index emits data-part="null" for a missing lesson')
  for (const id of IDS) {
    assert.ok(!new RegExp(`data-slug="${id}"[^>]*data-part="(undefined|null)"`).test(index), `${id}: bad part attribute`)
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

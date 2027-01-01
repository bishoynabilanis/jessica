#!/usr/bin/env node
// Every article page for a Term 1 lesson whose grade has a term-review page must
// link that page, and no other article may link one. The twelve Primary 1 pages
// are committed by hand (no generator in this repo writes them), so this check is
// the only thing that keeps them in step with the rest.
import fs from 'node:fs'
import path from 'node:path'

const REVIEW_T1 = { 1: 'review-t1-primary-1', 7: 'review-t1-prep-1', 8: 'review-t1-prep-2', 9: 'review-t1-prep-3' }
// The slug carries both facts: p1/p4/p5/p6 are Primary 1/4/5/6, p2/p3 are Prep 2/3
// (they were numbered on from the primary set), and pr1..pr3 are Prep 1..3.
const GRADE_BY_PREFIX = { p1: 1, p2: 8, p3: 9, p4: 4, p5: 5, p6: 6, pr1: 7, pr2: 8, pr3: 9 }
const dir = 'public/articles'
const pages = fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'index.html')) && !d.startsWith('review-') && d !== 'index.html')

let checked = 0
let linked = 0
const problems = []
for (const slug of pages.sort()) {
  const html = fs.readFileSync(path.join(dir, slug, 'index.html'), 'utf8')
  const parts = slug.split('-')
  const grade = GRADE_BY_PREFIX[parts[0]]
  const wanted = parts[1] === 't1' && REVIEW_T1[grade] ? REVIEW_T1[grade] : null
  const found = /class="term-review"[\s\S]{0,200}?href="\.\.\/(review-t1-[a-z0-9-]+)\/"/.exec(html)
  checked += 1
  if (wanted && !found) problems.push(`${slug}: missing the review link to ${wanted}`)
  if (wanted && found && found[1] !== wanted) problems.push(`${slug}: links ${found[1]}, expected ${wanted}`)
  if (!wanted && found) problems.push(`${slug}: has a review link but its grade or term has no review page`)
  if (wanted && found) linked += 1
}

const index = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
for (const slug of Object.values(REVIEW_T1)) {
  if (!index.includes(`href="${slug}/"`)) problems.push(`articles index: missing ${slug}`)
}
const watch = fs.readFileSync('public/watch/index.html', 'utf8')
for (const slug of Object.values(REVIEW_T1)) {
  if (!watch.includes(`href="../articles/${slug}/"`)) problems.push(`watch index: missing ${slug}`)
}

// The grade hubs and /learn/ are the pages exam-season search lands on, and until
// idea 317 none of them named a review page. Each hub must link its own grade's
// page; the /learn/ index must carry all four.
const HUBS = { 'grade-7': 'review-t1-prep-1', 'grade-8': 'review-t1-prep-2', 'grade-9': 'review-t1-prep-3', 'primary-1': 'review-t1-primary-1' }
for (const [hub, slug] of Object.entries(HUBS)) {
  const file = path.join(dir, hub, 'index.html')
  if (!fs.existsSync(file)) continue
  const html = fs.readFileSync(file, 'utf8')
  if (!html.includes('class="term-review"') || !html.includes(`href="../../articles/${slug}/"`)) {
    problems.push(`${hub} hub: missing the review link to ${slug}`)
  }
}
// The /learn/ grade hubs are where a student browses a grade unit by unit, and until
// idea 333 neither of them named a review page or the grade's playlist. Each hub must
// carry its own grade's review line; a grade with no review page must carry none.
const LEARN_HUBS = { 'prep3-english-t1': 'review-t1-prep-3', 'prim5-english-t1': null }
for (const [hub, slug] of Object.entries(LEARN_HUBS)) {
  const file = path.join('public/learn', hub, 'index.html')
  if (!fs.existsSync(file)) continue
  const html = fs.readFileSync(file, 'utf8')
  const has = html.includes('class="term-review"')
  if (!slug && has) problems.push(`learn/${hub}: has a review line but its grade has no review page`)
  if (slug && (!has || !html.includes(`href="../../articles/${slug}/"`))) {
    problems.push(`learn/${hub}: missing the review link to ${slug}`)
  }
}
const learnFile = 'public/learn/index.html'
if (fs.existsSync(learnFile)) {
  const html = fs.readFileSync(learnFile, 'utf8')
  if (!html.includes('class="term-review"')) problems.push('learn index: no term-review line')
  for (const slug of Object.values(REVIEW_T1)) {
    if (!html.includes(`href="../articles/${slug}/"`)) problems.push(`learn index: missing ${slug}`)
  }
}

// The review lessons are lessons of the same term and they have article pages, but
// the review page used to list only the six units, so a reader revising from it never
// reached them (idea 323). Each review page must link every review-lesson article of
// its own grade; the list comes from the built pages, not from a typed table.
const REVIEW_PAGE = { 'review-t1-primary-1': 1, 'review-t1-prep-1': 7, 'review-t1-prep-2': 8, 'review-t1-prep-3': 9 }
const reviewLessons = fs.readdirSync(dir)
  .filter((d) => /-r\d+-l\d+$/.test(d) && fs.existsSync(path.join(dir, d, 'index.html')))
for (const [page, grade] of Object.entries(REVIEW_PAGE)) {
  const file = path.join(dir, page, 'index.html')
  if (!fs.existsSync(file)) continue
  const html = fs.readFileSync(file, 'utf8')
  const mine = reviewLessons.filter((slug) => GRADE_BY_PREFIX[slug.split('-')[0]] === grade)
  for (const slug of mine) {
    // Exactly once: a page that lists its review lessons inside its units and then
    // appends them again links every one of them twice (Ibrahim on #495).
    const hits = html.split(`href="../${slug}/"`).length - 1
    if (hits === 0) problems.push(`${page}: does not link the review lesson ${slug}`)
    if (hits > 1) problems.push(`${page}: links the review lesson ${slug} ${hits} times`)
  }
}

// A video chip must belong to the row it sits on and open a page that exists: a
// chip on the wrong lesson sends a reader to a video about something else, which is
// exactly why prep 1 was left out of the chip until its remap landed (idea 325).
// The rows are cut apart before the chip is looked for: one pattern allowed to run
// past `</li>` pairs a row's article with the next row's chip, so a chip deleted from
// the end of the page still passed and a chip deleted from the middle blamed the row
// above it (Yasser on #496).
const CHIP_GRADES = new Set([1, 7, 8, 9])
for (const [page, grade] of Object.entries(REVIEW_PAGE)) {
  const file = path.join(dir, page, 'index.html')
  if (!fs.existsSync(file)) continue
  const html = fs.readFileSync(file, 'utf8')
  const rows = html.split('<li class="rev-row">').slice(1).map((raw) => {
    const close = raw.indexOf('</li>')
    return close === -1 ? raw : raw.slice(0, close)
  })
  for (const row of rows) {
    const article = (row.match(/^<a href="\.\.\/([a-z0-9-]+)\/">/) || [])[1]
    if (!article) {
      problems.push(`${page}: a review row does not open with its own lesson link`)
      continue
    }
    const watch = (row.match(/<a class="vid" href="\.\.\/\.\.\/watch\/([a-z0-9-]+)\/">/) || [])[1]
    if (!watch) {
      if (CHIP_GRADES.has(grade)) problems.push(`${page}: the row for ${article} has no video chip`)
      continue
    }
    const watchFile = path.join('public', 'watch', watch, 'index.html')
    if (!fs.existsSync(watchFile)) {
      problems.push(`${page}: the video chip on ${article} points at a missing page (${watch})`)
      continue
    }
    // The chip belongs to its row when the video page links that row's article:
    // grade 8 and 9 name their watch pages pr2-/p3- while the article keeps p2-/p3-,
    // so the slug alone cannot prove the pairing.
    const watchHtml = fs.readFileSync(watchFile, 'utf8')
    if (!watchHtml.includes(`articles/${article}/`)) {
      problems.push(`${page}: the video chip on ${article} opens ${watch}, which links another lesson`)
    }
  }
}

// The review pages declare an ItemList so a crawler reads the lessons and their order
// instead of inferring them from HTML; the list must be exactly the rows the page shows,
// in the same order (idea 326).
for (const page of Object.keys(REVIEW_PAGE)) {
  const file = path.join(dir, page, 'index.html')
  if (!fs.existsSync(file)) continue
  const html = fs.readFileSync(file, 'utf8')
  const rows = html.split('<li class="rev-row">').slice(1).map((raw) => {
    const close = raw.indexOf('</li>')
    const row = close === -1 ? raw : raw.slice(0, close)
    return (row.match(/^<a href="\.\.\/([a-z0-9-]+)\/">/) || [])[1]
  }).filter(Boolean)
  const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
  const parsed = []
  for (const b of blocks) {
    try { parsed.push(JSON.parse(b)) } catch { problems.push(`${page}: a structured-data block is not valid JSON`) }
  }
  const list = parsed.find((d) => d['@type'] === 'ItemList')
  if (!list) {
    problems.push(`${page}: the structured data carries no ItemList`)
    continue
  }
  if (list.numberOfItems !== rows.length) {
    problems.push(`${page}: the ItemList says ${list.numberOfItems} lessons, the page shows ${rows.length}`)
  }
  if (list.itemListOrder !== 'https://schema.org/ItemListOrderAscending') {
    problems.push(`${page}: itemListOrder is ${list.itemListOrder || 'missing'}, expected ItemListOrderAscending`)
  }
  const items = list.itemListElement || []
  if (items.length !== rows.length) {
    problems.push(`${page}: the ItemList carries ${items.length} items, the page shows ${rows.length}`)
  }
  // The expected address is the row's own href resolved against the page, so a prefix
  // pasted onto the review page's own path cannot pass: an ItemList item that points
  // into the page's directory is a dead link even when the slug matches (Ibrahim on #497).
  const canon = (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1]
  if (!canon) problems.push(`${page}: no canonical link to resolve the rows against`)
  items.forEach((it, i) => {
    if (it.position !== i + 1) problems.push(`${page}: ItemList position ${it.position} sits at index ${i}`)
    if (!rows[i]) return
    const expected = canon ? new URL(`../${rows[i]}/`, canon).href : null
    if (expected && String(it.url) !== expected) {
      problems.push(`${page}: ItemList item ${i + 1} is ${it.url}, the row's href resolves to ${expected}`)
    }
    if (!fs.existsSync(path.join(dir, rows[i], 'index.html'))) {
      problems.push(`${page}: the row ${rows[i]} has no article page`)
    }
  })
}

// The two welcome surfaces that send a parent to a grade's books must reach that grade's
// review page too: the grades index and the home page carried no review link at all
// (idea 328). The href is checked with the page's own prefix, so a link that only works
// from one of the two depths fails.
for (const [file, prefix] of [['public/welcome/index.html', '../'], ['public/welcome/grades/index.html', '../../'], ['public/welcome/topics/index.html', '../../']]) {
  if (!fs.existsSync(file)) {
    problems.push(`${file}: the page is missing`)
    continue
  }
  const html = fs.readFileSync(file, 'utf8')
  if (!html.includes('class="term-review"')) problems.push(`${file}: no term-review line`)
  for (const page of Object.keys(REVIEW_PAGE)) {
    if (!html.includes(`href="${prefix}articles/${page}/"`)) problems.push(`${file}: does not link ${page}`)
  }
}

if (problems.length) {
  for (const p of problems) console.error(`FAIL ${p}`)
  process.exit(1)
}
console.log(`term-review links: ${linked}/${checked} article pages linked, both indexes and the grade hubs carry the review pages, /learn/ carries all four`)

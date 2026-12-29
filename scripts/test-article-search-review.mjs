#!/usr/bin/env node
/* Does the articles search know the four term-review pages the hub links?

   The hub's «مراجعة الترم الأول» line links the four review pages, but the search
   on the same page only carried the 134 lesson articles, so typing «مراجعة» there
   returned lessons and never the review page itself (idea 260).

   This reads the hub, takes the review links it actually prints, and checks every
   one of them is in search-index.json with a real title, a grade, and no duplicate
   slug. It then runs the same normalisation search.js uses over the index and
   checks «مراجعة» reaches all four.

   ARTICLE_SEARCH_REVIEW_BAD=1 must FAIL (it drops the last review entry). */
import fs from 'node:fs'

const ART = 'public/articles'
const BAD = process.env.ARTICLE_SEARCH_REVIEW_BAD
let fails = 0, n = 0
const chk = (c, m) => { n++; if (!c) { fails++; console.log('FAIL: ' + m) } }

const hub = fs.readFileSync(`${ART}/index.html`, 'utf8')
const linked = [...new Set([...hub.matchAll(/href="(review-t1-[a-z0-9-]+)\/"/g)].map((m) => m[1]))]
chk(linked.length === 4, `the hub links the four review pages (${linked.length})`)

let index = JSON.parse(fs.readFileSync(`${ART}/search-index.json`, 'utf8'))
if (BAD === '1') index = index.filter((e) => e.slug !== 'review-t1-prep-3')

const bySlug = new Map(index.map((e) => [e.slug, e]))
const slugs = index.map((e) => e.slug)
chk(new Set(slugs).size === slugs.length, 'no duplicate slug in the index')

for (const slug of linked) {
  const e = bySlug.get(slug)
  chk(!!e, `${slug} is in the index`)
  if (!e) continue
  chk(typeof e.title === 'string' && e.title.trim().length > 5, `${slug} carries its page title`)
  chk(Number.isInteger(e.grade) && e.grade > 0, `${slug} carries a grade`)
  chk(typeof e.grade_ar === 'string' && e.grade_ar.length > 0, `${slug} carries the Arabic grade name`)
  chk(typeof e.grade_en === 'string' && e.grade_en.length > 0, `${slug} carries the English grade name`)
  chk(Number.isInteger(e.unit), `${slug} carries an integer unit`)
  chk(fs.existsSync(`${ART}/${slug}/index.html`), `${slug} points at a page that exists`)
}

/* search.js normalises the query and the searchable text the same way; keep the two
   in step here so a spelling change in one place cannot pass silently. */
const normalize = (value) => value.normalize('NFKD').toLowerCase()
  .replace(/\p{M}|ـ/gu, '').replace(/ى/g, 'ي')
  .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 15))
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const searchable = (item) => normalize(
  `${item.title} ${item.grade_ar} ${item.grade_en} grade ${item.grade} الصف ${item.grade} unit ${item.unit} الوحدة ${item.unit} وحدة`,
)
const hits = (query) => index.filter((e) => searchable(e).includes(normalize(query)))

const reviewHits = hits('مراجعة').filter((e) => e.slug.startsWith('review-t1-'))
chk(reviewHits.length === 4, `«مراجعة» reaches the four review pages (${reviewHits.length})`)
for (const slug of linked) chk(hits('مراجعة').some((e) => e.slug === slug), `«مراجعة» reaches ${slug}`)

const lessons = index.filter((e) => !e.slug.startsWith('review-t1-'))
chk(lessons.length === 134, `the 134 lesson articles are still there (${lessons.length})`)
chk(index.length === 138, `the index is 134 lessons + 4 reviews (${index.length})`)

if (fails) { console.log(`article search review FAIL ${fails} of ${n}`); process.exit(1) }
console.log(`article search review: ok (${linked.length} review pages in the index, «مراجعة» reaches all of them)`)

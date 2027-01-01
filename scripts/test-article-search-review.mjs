#!/usr/bin/env node
/* Does the articles search know the four term-review pages the hub links, and does
   it read a grade the way the reader writes it?

   The hub's «مراجعة الترم الأول» line links the four review pages, but the search
   on the same page only carried the lesson articles, so typing «مراجعة» there
   returned lessons and never the review page itself (idea 260).

   This reads the hub, takes the review links it actually prints, and checks every
   one of them is in search-index.json with a real title, a grade, and no duplicate
   slug. The query cases below run through the same module the page loads
   (public/articles/search-core.mjs), so what is proven here is what the browser
   does — including «مراجعة الصف الأول الإعدادي», which used to return three
   reviews because «الأول» is a word in every review title (Ibrahim on #458), and
   «مراجعة الترم الثاني», which used to return the term-1 reviews.

   ARTICLE_SEARCH_REVIEW_BAD=1 must FAIL (it drops the last review entry). */
import fs from 'node:fs'
import { articleSearchText, parseArticleQuery, matchesArticle } from '../public/articles/search-core.mjs'

const ART = 'public/articles'
const BAD = process.env.ARTICLE_SEARCH_REVIEW_BAD
let fails = 0, n = 0
const chk = (c, m) => { n++; if (!c) { fails++; console.log('FAIL: ' + m) } }

const hub = fs.readFileSync(`${ART}/index.html`, 'utf8')
const linked = [...new Set([...hub.matchAll(/href="(review-t1-[a-z0-9-]+)\/"/g)].map((m) => m[1]))]
chk(linked.length === 4, `the hub links the four review pages (${linked.length})`)

/* The page has to load search.js as a module: the matching rules are an import. */
chk(/<script src="search\.js" type="module"><\/script>/.test(hub), 'the hub loads search.js as a module')
const js = fs.readFileSync(`${ART}/search.js`, 'utf8')
chk(/from '\.\/search-core\.mjs'/.test(js), 'search.js imports the shared matching rules')
chk(/from '\.\.\/watch\/search-core\.mjs'/.test(fs.readFileSync(`${ART}/search-core.mjs`, 'utf8')),
  'the article rules reuse the /watch/ grade parsing')

let index = JSON.parse(fs.readFileSync(`${ART}/search-index.json`, 'utf8'))
if (BAD === '1') index = index.filter((e) => e.slug !== 'review-t1-prep-3')
/* BAD=2 puts back the old behaviour: every query word has to appear somewhere in
   the entry, grades included, so a spelled grade is just another word. */
const naive = BAD === '2'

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
  chk(e.kind === 'review', `${slug} is marked kind=review`)
  chk(e.unit === null, `${slug} carries no unit (${JSON.stringify(e.unit)})`)
  chk(Number(e.term) === 1, `${slug} carries its term (${e.term})`)
  chk(!/الوحدة 0|وحدة 0|unit 0/.test(articleSearchText(e)), `${slug} is not searchable by «الوحدة 0»`)
  chk(fs.existsSync(`${ART}/${slug}/index.html`), `${slug} points at a page that exists`)
}

const search = (query) => {
  const parsed = parseArticleQuery(query)
  if (naive) {
    const words = query.normalize('NFKD').toLowerCase().replace(/\p{M}|ـ/gu, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean)
    return index.filter((e) => {
      const text = articleSearchText(e)
      return words.every((w) => text.includes(w))
    })
  }
  return index.filter((e) => matchesArticle(e, parsed))
}
const reviewSlugs = (query) => search(query).map((e) => e.slug).filter((s) => s.startsWith('review-t1-'))

const all = reviewSlugs('مراجعة')
chk(all.length === 4, `«مراجعة» reaches the four review pages (${all.length}: ${all.join(', ')})`)

/* The spelled grade is a filter, not the word «الأول» that sits in every review
   title: no page of another grade may come back. The hits that remain are the four
   أولى إعدادي «مراجعة» lesson articles plus the term review page itself. */
const spelled = search('مراجعة الصف الأول الإعدادي')
const wrongGrade = spelled.filter((e) => Number(e.grade) !== 7)
chk(spelled.length > 0, '«مراجعة الصف الأول الإعدادي» returns something')
chk(wrongGrade.length === 0,
  `«مراجعة الصف الأول الإعدادي» returns no other grade (${wrongGrade.map((e) => `${e.slug}:${e.grade}`).join(', ') || 'none'})`)
chk(spelled.some((e) => e.slug === 'review-t1-prep-1'), '«مراجعة الصف الأول الإعدادي» includes review-t1-prep-1')
for (const other of ['review-t1-primary-1', 'review-t1-prep-2', 'review-t1-prep-3']) {
  chk(!spelled.some((e) => e.slug === other), `«مراجعة الصف الأول الإعدادي» excludes ${other}`)
}

const term2 = reviewSlugs('مراجعة الترم الثاني')
chk(term2.length === 0, `«مراجعة الترم الثاني» returns no term-1 review (${term2.join(', ') || 'none'})`)

/* Number(null) is 0, so «الوحدة 0» used to reach every review row. */
const unit0 = search('الوحدة 0')
chk(unit0.length === 0, `«الوحدة 0» returns nothing (${unit0.map((e) => e.slug).join(', ') || 'none'})`)

/* A lesson query still works, and a unit filter still excludes the unitless reviews. */
const unit6 = search('الوحدة 6')
chk(unit6.length > 0 && unit6.every((e) => e.unit === 6), `«الوحدة 6» stays on unit 6 (${unit6.length})`)
chk(unit6.every((e) => !e.slug.startsWith('review-t1-')), 'the unit filter excludes the review pages')

/* Counted from the pages on disk, not typed: a hardcoded total goes stale the first
   time an article is added, and a guard that has to be edited for every new article
   stops being a guard. What must hold is that the index carries every lesson page
   that exists, plus the four review pages. */
const lessonPages = fs.readdirSync(ART).filter((d) => d !== 'index.html'
  && !d.startsWith('review-') && !/^(grade-|primary-)/.test(d)
  && fs.existsSync(`${ART}/${d}/index.html`))
const lessons = index.filter((e) => !e.slug.startsWith('review-t1-'))
chk(lessons.length === lessonPages.length, `every lesson page is in the index (${lessons.length} of ${lessonPages.length})`)
chk(index.length === lessonPages.length + linked.length, `the index is ${lessonPages.length} lessons + ${linked.length} reviews (${index.length})`)

if (fails) { console.log(`article search review FAIL ${fails} of ${n}`); process.exit(1) }
console.log(`article search review: ok (${linked.length} review pages in the index, «مراجعة» reaches all of them)`)



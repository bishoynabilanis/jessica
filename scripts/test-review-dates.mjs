#!/usr/bin/env node
/* Do the four term-review pages say when they were published and when they last changed?

   The 134 lesson pages all carried a visible date and a datePublished; the four review
   hubs - the pages a parent opens the week before the exam - carried no date at all, in
   the markup or in their CollectionPage (idea 270). They now state both: the day the
   page first went live (2026-12-11, fixed) and the day its newest lesson went up, which
   is what "last updated" means for a page that is a list of lessons.

   The lesson dates are read back from the lesson pages themselves, so the check fails if
   a review ever claims to be fresher than the newest thing it points at - or older than
   the day it was published.

   REVIEW_DATES_BAD=1 must FAIL (it pushes one page's visible date back a day). */
import fs from 'node:fs'
import path from 'node:path'

const BAD = process.env.REVIEW_DATES_BAD === '1'
const PUBLISHED = '2026-12-11' // the day these four pages first went live (git)
const PAGES = ['review-t1-prep-1', 'review-t1-prep-2', 'review-t1-prep-3', 'review-t1-primary-1']
const file = (slug) => path.join('public', 'articles', slug, 'index.html')

let fails = 0, n = 0
const chk = (c, m) => { n++; if (!c) { fails++; console.log('FAIL: ' + m) } }

for (const slug of PAGES) {
  let html
  try {
    html = fs.readFileSync(file(slug), 'utf8')
  } catch {
    chk(false, `${slug}: the review page is built`)
    continue
  }
  if (BAD && slug === PAGES[0]) {
    html = html.replace(/<time datetime="(\d{4}-\d{2}-\d{2})">/, (_m, d) => {
      const prev = new Date(Date.parse(d) - 86400000).toISOString().slice(0, 10)
      return `<time datetime="${prev}">`
    })
  }

  // The attribute is ISO; the reader sees an Arabic date, so a right-to-left line cannot
  // flip the number order (Yasser rendered it as 28-12-2026 before this).
  const stamp = html.match(/<p class="pubdate">آخر تحديث: <time datetime="(\d{4}-\d{2}-\d{2})">([^<]*)<\/time>/)
  const shown = stamp ? stamp[1] : undefined
  chk(!!shown, `${slug}: shows a visible last-updated date`)
  chk(stamp && /[٠-٩]/.test(stamp[2]) && !/\d/.test(stamp[2]), `${slug}: the visible date is written in Arabic digits (${stamp ? stamp[2] : 'none'})`)

  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1])
  const ld = blocks.find((b) => b.includes('"CollectionPage"')) || ''
  const published = (ld.match(/"datePublished": "(\d{4}-\d{2}-\d{2})"/) || [])[1]
  const modified = (ld.match(/"dateModified": "(\d{4}-\d{2}-\d{2})"/) || [])[1]
  chk(published === PUBLISHED, `${slug}: datePublished is the page's first day (${PUBLISHED}, got ${published})`)
  chk(!!modified, `${slug}: the CollectionPage carries dateModified`)

  // The newest lesson the page links, read from each lesson page's own datePublished.
  const lessons = [...html.matchAll(/<li class="rev-row"><a href="\.\.\/([a-z0-9-]+)\/">/g)].map((m) => m[1])
  chk(lessons.length > 5, `${slug}: links its lessons (${lessons.length})`)
  let newest = null
  for (const lesson of lessons) {
    let body
    try {
      body = fs.readFileSync(path.join('public', 'articles', lesson, 'index.html'), 'utf8')
    } catch { continue }
    const d = (body.match(/"datePublished":\s*"(\d{4}-\d{2}-\d{2})/) || [])[1]
    if (d && (!newest || d > newest)) newest = d
  }
  const want = newest && newest > PUBLISHED ? newest : PUBLISHED
  chk(shown === want, `${slug}: the visible date is its newest lesson (${want}, got ${shown})`)
  chk(modified === want, `${slug}: dateModified is its newest lesson (${want}, got ${modified})`)
  chk(modified >= published, `${slug}: a page is not modified before it was published`)
}

if (fails) { console.log(`review dates FAIL ${fails} of ${n}`); process.exit(1) }
console.log(`review dates: ok (${n} checks over ${PAGES.length} term-review pages)`)

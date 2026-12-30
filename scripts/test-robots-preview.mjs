#!/usr/bin/env node
/* Does every page a search engine is told about allow a large image preview?

   Google's own rule (developers.google.com/search/docs/crawling-indexing/robots-meta-tag):
   "If you don't specify the max-image-preview rule, Google may show an image preview
   of the default size", and large means "up to the width of the viewport ... web
   search, Google Images, Discover". 468 of the site's pages declared it; the 145
   /articles/ pages and the 3 /learn/ pages declared no robots meta at all, so their
   picture was capped at the default size even though the page already published a
   1280x720 og:image (idea 265).

   The guard is the sitemap: every URL in it must carry the line. The moved-lesson
   stub /watch/pr2-t1-u3-l2/ is the one page that must NOT have it — its canonical
   points at /watch/prep-2-t1-u3-l2-advice/ and it is deliberately out of the sitemap —
   so this test also fails if that stub ever enters the sitemap, which would make the
   exemption meaningless.

   ROBOTS_BAD=1 must FAIL (it changes the expected value, so every page is wrong). */
import fs from 'node:fs'
import path from 'node:path'
import { BASE, readUrlEntries } from './sitemap-files.mjs'

const BAD = process.env.ROBOTS_BAD
const WANT = BAD === '1' ? 'index,follow,max-image-preview:standard' : 'index,follow,max-image-preview:large'
const STUB = `${BASE}/watch/pr2-t1-u3-l2/`

const entries = readUrlEntries()
let fails = 0, n = 0, ok = 0
const chk = (c, m) => { n++; if (!c) { fails++; console.log('FAIL: ' + m) } }

chk(entries.length > 600, `the sitemap lists the site's pages (${entries.length})`)
chk(!entries.some(({ loc }) => loc === STUB), 'the moved-lesson stub stays out of the sitemap')

for (const { loc } of entries) {
  if (!loc.startsWith(BASE + '/')) { chk(false, `${loc}: is not on this site`); continue }
  const rel = loc.slice(BASE.length)
  // The site root has no committed page under public/: the app shell is built by
  // Vite from the repo root, so that is where its robots line lives.
  const file = loc === BASE + '/' ? 'index.html' : path.join('public', rel.endsWith('/') ? `${rel}index.html` : rel)
  let html
  try {
    html = fs.readFileSync(file, 'utf8')
  } catch {
    chk(false, `${loc}: has no built page at ${file}`)
    continue
  }
  const robots = (html.match(/<meta name="robots" content="([^"]*)"/) || [])[1]
  chk(robots === WANT, `${loc}: declares ${WANT} (got ${robots === undefined ? 'no robots meta' : robots})`)
  if (robots === WANT) ok++
}

// One line per page, exactly once: a second copy is a duplicate the head never needed.
for (const { loc } of entries.slice(0, 20)) {
  const rel = loc.slice(BASE.length)
  const file = loc === BASE + '/' ? 'index.html' : path.join('public', rel.endsWith('/') ? `${rel}index.html` : rel)
  if (!fs.existsSync(file)) continue
  const html = fs.readFileSync(file, 'utf8')
  chk((html.match(/<meta name="robots"/g) || []).length === 1, `${loc}: carries one robots meta, not two`)
}

chk(ok > 600, `the pages are covered (${ok})`)

if (fails) { console.log(`robots preview FAIL ${fails} of ${n}`); process.exit(1) }
console.log(`robots preview: ok (${ok} sitemap pages declare index,follow,max-image-preview:large)`)

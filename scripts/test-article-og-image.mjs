#!/usr/bin/env node
/* Does every article page hand link previews a picture big enough to show?

   Every article pointed its og:image at YouTube's hqdefault (480×360) while the same
   video had maxresdefault (1280×720), and the page never said how big the picture
   was or what it showed. ogp.me makes og:image:width, og:image:height and
   og:image:alt official properties, and says a page that sets og:image should set
   og:image:alt (idea 261).

   The sizes come from scripts/og-image-variants.json, which
   scripts/og-image-variants.mjs records once by asking YouTube; this checks that
   every page uses the size recorded for its own video, that the numbers agree with
   the file name, that the alt text is the page's own title, and that the id in the
   picture is the id of the video the page embeds — never a made-up one.

   OG_IMAGE_BAD=1 must FAIL (it drops og:image:width from the first article page). */
import fs from 'node:fs'
import path from 'node:path'

const ART = 'public/articles'
const BAD = process.env.OG_IMAGE_BAD
const recorded = JSON.parse(fs.readFileSync('scripts/og-image-variants.json', 'utf8'))
let fails = 0, n = 0
const chk = (c, m) => { n++; if (!c) { fails++; console.log('FAIL: ' + m) } }

const pages = fs.readdirSync(ART, { withFileTypes: true })
  .filter((d) => d.isDirectory()).map((d) => path.join(ART, d.name, 'index.html'))
  .filter((f) => fs.existsSync(f))

let articles = 0, hubs = 0, p1 = 0
const seen = new Set()
for (const file of pages) {
  let html = fs.readFileSync(file, 'utf8')
  const ogImage = (html.match(/<meta property="og:image" content="([^"]+)"/) || [])[1] || ''
  if (!ogImage) { chk(false, `${file}: has og:image`); continue }
  const embed = (html.match(/youtube-nocookie\.com\/embed\/([A-Za-z0-9_-]+)/) || [])[1]
  if (!embed) {
    // Hubs and the term-review pages have no video; they keep the site card.
    hubs++
    chk(/\/og\.jpg$/.test(ogImage), `${file}: a page with no video uses the site card (${ogImage})`)
    continue
  }
  // The twelve Primary 1 pages are not built by build_articles.py and `npm run
  // content` does not regenerate them, so they still carry the old head. They are
  // counted here and reported, not silently passed (follow-up, not this PR).
  if (/\/p1-/.test(file)) { p1++; continue }
  articles++
  if (BAD === '1' && articles === 1) html = html.replace(/<meta property="og:image:width"[^>]*>/, '')

  const width = (html.match(/<meta property="og:image:width" content="(\d+)"/) || [])[1]
  const height = (html.match(/<meta property="og:image:height" content="(\d+)"/) || [])[1]
  const alt = (html.match(/<meta property="og:image:alt" content="([^"]*)"/) || [])[1]
  const ogTitle = (html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1] || ''
  const jsonImage = (html.match(/"image":\s*\[\s*"([^"]+)"/) || [])[1] || ''
  const match = ogImage.match(/^https:\/\/i\.ytimg\.com\/vi\/([A-Za-z0-9_-]+)\/([a-z]+)\.jpg$/)

  chk(!!match, `${file}: og:image is a YouTube thumbnail (${ogImage})`)
  if (!match) continue
  const [, id, variant] = match
  chk(id === embed, `${file}: og:image uses the embedded video's id (${id} vs ${embed})`)
  const want = recorded[id]
  chk(!!want, `${file}: ${id} is in scripts/og-image-variants.json`)
  if (want) {
    chk(variant === want.file, `${file}: uses the recorded size ${want.file} (got ${variant})`)
    chk(Number(width) === want.width && Number(height) === want.height,
      `${file}: width/height match ${want.file} (${width}×${height}, want ${want.width}×${want.height})`)
  }
  chk(!!alt && alt.trim().length > 5, `${file}: og:image:alt is not empty`)
  chk(alt === ogTitle, `${file}: og:image:alt is the page's own title`)
  // The older-format pages (build.py) declare no Article image at all; when a page
  // does declare one it must be the same picture the preview uses.
  if (jsonImage) chk(jsonImage === ogImage, `${file}: the Article image is the same picture (${jsonImage})`)
  seen.add(variant)
}

chk(articles > 100, `most pages are articles (${articles})`)
chk(p1 === 12, `the twelve Primary 1 pages are outside this build (${p1})`)
chk(seen.has('maxresdefault'), 'the articles use the large thumbnail')
chk(Object.keys(recorded).length > 100, `the variant map covers the videos (${Object.keys(recorded).length})`)

if (fails) { console.log(`article og image FAIL ${fails} of ${n}`); process.exit(1) }
console.log(`article og image: ok (${articles} article pages, ${hubs} without a video, ${p1} Primary 1 pages still on the old head)`)

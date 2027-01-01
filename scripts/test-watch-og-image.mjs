#!/usr/bin/env node
/* Does every /watch/ page tell a link preview how big its picture is, and what it shows?

   The 222 /watch/ pages carried og:image — maxresdefault for the 220 video pages —
   but not one of them declared og:image:width, og:image:height or og:image:alt, and
   the picture URL was written by hand as maxresdefault with no check that the size
   exists (a size YouTube does not have answers with a 1 KB placeholder). ogp.me
   makes the three properties official and says a page that sets og:image should set
   og:image:alt (idea 262).

   The sizes come from scripts/og-image-variants.json, recorded once by
   scripts/og-image-variants.mjs. This checks every page: the recorded size, the
   numbers agreeing with the file name, the id being the video the page embeds, and
   a real alt. The two hub pages have no video; they carry the site card and must
   declare its real 1200×630.

   WATCH_OG_BAD=1 must FAIL (it drops og:image:width from the first page). */
import fs from 'node:fs'
import path from 'node:path'

const BAD = process.env.WATCH_OG_BAD
const recorded = JSON.parse(fs.readFileSync('scripts/og-image-variants.json', 'utf8'))
let fails = 0, n = 0
const chk = (c, m) => { n++; if (!c) { fails++; console.log('FAIL: ' + m) } }

const pages = []
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name === 'index.html') pages.push(full)
  }
}
walk('public/watch')

let video = 0, card = 0, redirects = 0
for (const file of pages.sort()) {
  let html = fs.readFileSync(file, 'utf8')
  // A moved slug leaves a redirect stub behind (no head of its own).
  if (/http-equiv="refresh"/i.test(html)) { redirects++; continue }
  const image = (html.match(/<meta property="og:image" content="([^"]+)"/) || [])[1] || ''
  if (!image) { chk(false, `${file}: has og:image`); continue }
  if (BAD === '1' && pages.indexOf(file) === 0) html = html.replace(/<meta property="og:image:width"[^>]*>/, '')

  const width = (html.match(/<meta property="og:image:width" content="(\d+)"/) || [])[1]
  const height = (html.match(/<meta property="og:image:height" content="(\d+)"/) || [])[1]
  const alt = (html.match(/<meta property="og:image:alt" content="([^"]*)"/) || [])[1]

  if (/\/og\.jpg$/.test(image)) {
    card++
    chk(width === '1200' && height === '630', `${file}: the site card declares 1200×630 (${width}×${height})`)
    chk(!!alt && alt.trim().length > 3, `${file}: the site card has alt text`)
    continue
  }

  video++
  const match = image.match(/^https:\/\/i\.ytimg\.com\/vi\/([A-Za-z0-9_-]+)\/([a-z]+)\.jpg$/)
  chk(!!match, `${file}: og:image is a YouTube thumbnail (${image})`)
  if (!match) continue
  const [, id, size] = match
  const embed = (html.match(/youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]+)/) || [])[1]
  chk(!embed || embed === id, `${file}: the picture is the embedded video (${id} vs ${embed})`)
  const want = recorded[id]
  chk(!!want, `${file}: ${id} is in scripts/og-image-variants.json`)
  if (want) {
    chk(size === want.file, `${file}: uses the recorded size ${want.file} (got ${size})`)
    chk(Number(width) === want.width && Number(height) === want.height,
      `${file}: width/height match ${want.file} (${width}×${height}, want ${want.width}×${want.height})`)
  }
  chk(!!alt && alt.trim().length > 3, `${file}: og:image:alt is not empty`)
}

chk(video > 200, `most pages are video pages (${video})`)
chk(card === 2, `the two hubs carry the site card (${card})`)
chk(pages.length === 225, `the watch section is 225 files (${pages.length})`)
chk(redirects === 1, `one moved-slug stub is skipped (${redirects})`)

if (fails) { console.log(`watch og image FAIL ${fails} of ${n}`); process.exit(1) }
console.log(`watch og image: ok (${video} video pages on their recorded size, ${card} site-card hubs at 1200×630, ${redirects} redirect stub)`)

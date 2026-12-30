#!/usr/bin/env node
/* Does every page on the site tell a link preview what picture it gets, how big it
   is, and what it shows?

   The articles (idea 261) and the /watch/ section (idea 262) were fixed in their
   builders. The rest of the site — the book-download pages, the monthly plans, the
   guides, the English pages, the hubs — still shipped an og:image with no size and
   no alt, and four pages pointed at card files that are not in public/ at all, so a
   crawler got a 404 for the picture (idea 263).

   scripts/normalize-og-image.mjs repairs all of it in place from two recorded maps:
   scripts/og-image-variants.json (YouTube sizes) and scripts/og-card-sizes.json (the
   site's own cards, measured from the file header). This test is the guard: every
   page with an og:image must declare the three properties, the numbers must agree
   with the recorded size, and a local picture must be a file that exists.

   SITE_OG_BAD=1 must FAIL (it drops og:image:width from the first page). */
import fs from 'node:fs'
import path from 'node:path'

const BAD = process.env.SITE_OG_BAD
const SITE = 'https://bishoynabilanis.github.io/jessica'
const variants = JSON.parse(fs.readFileSync('scripts/og-image-variants.json', 'utf8'))
const cards = JSON.parse(fs.readFileSync('scripts/og-card-sizes.json', 'utf8'))

let fails = 0, n = 0, pages = 0, video = 0, card = 0
const chk = (c, m) => { n++; if (!c) { fails++; console.log('FAIL: ' + m) } }

const files = []
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name === 'index.html') files.push(full)
  }
}
walk('public')
// The app shell is not under public/ — Vite builds it from the repo root — so it is
// checked here too, and it is the one page a visitor lands on first.
if (fs.existsSync('index.html')) files.push('index.html')

let first = true
for (const file of files.sort()) {
  let html = fs.readFileSync(file, 'utf8')
  const image = (html.match(/<meta property="og:image" content="([^"]+)"/) || [])[1]
  if (!image) continue
  pages++
  if (BAD === '1' && first) { html = html.replace(/<meta property="og:image:width"[^>]*>/, ''); first = false }
  // BAD=2 puts back the defect Ibrahim caught on #462: half a tag left behind as text.
  if (BAD === '2' && first) { html = html.replace(/<meta property="og:image:alt"[^>]*>/, (tag) => tag + ' />'); first = false }

  const width = (html.match(/<meta property="og:image:width" content="(\d+)"/) || [])[1]
  const height = (html.match(/<meta property="og:image:height" content="(\d+)"/) || [])[1]
  const alt = (html.match(/<meta property="og:image:alt" content="([^"]*)"/) || [])[1]
  chk(!!width && !!height, `${file}: declares the picture's size`)
  chk(!!alt && alt.trim().length > 2, `${file}: declares alt text`)

  // One set of tags, and no markup left showing as text at the top of the page.
  const head = html.slice(0, html.indexOf('</head>'))
  const occurrences = (re) => (head.match(re) || []).length
  chk(occurrences(/property="og:image"/g) === 1, `${file}: one og:image (${occurrences(/property="og:image"/g)})`)
  chk(occurrences(/property="og:image:width"/g) === 1, `${file}: one og:image:width (${occurrences(/property="og:image:width"/g)})`)
  chk(occurrences(/property="og:image:height"/g) === 1, `${file}: one og:image:height (${occurrences(/property="og:image:height"/g)})`)
  chk(occurrences(/property="og:image:alt"/g) === 1, `${file}: one og:image:alt (${occurrences(/property="og:image:alt"/g)})`)
  const headText = head.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]*>/g, '')
  chk(!/\/>/.test(headText) && !/&gt;/.test(headText), `${file}: no tag fragment left as text in the head`)

  const youtube = image.match(/^https:\/\/i\.ytimg\.com\/vi\/([A-Za-z0-9_-]+)\/([a-z]+)\.jpg$/)
  if (youtube) {
    video++
    const want = variants[youtube[1]]
    chk(!!want, `${file}: ${youtube[1]} has a recorded size`)
    if (want) {
      chk(youtube[2] === want.file, `${file}: uses the recorded size ${want.file} (got ${youtube[2]})`)
      chk(Number(width) === want.width && Number(height) === want.height,
        `${file}: ${width}×${height} matches ${want.file} (${want.width}×${want.height})`)
    }
    continue
  }

  card++
  chk(image.startsWith(SITE + '/'), `${file}: the card is served from this site (${image})`)
  if (!image.startsWith(SITE + '/')) continue
  const local = image.slice(SITE.length)
  const size = cards[local]
  chk(!!size, `${file}: ${local} is a file that exists in public/`)
  if (size) {
    chk(Number(width) === size.width && Number(height) === size.height,
      `${file}: ${width}×${height} matches ${local} (${size.width}×${size.height})`)
  }
  chk(fs.existsSync(path.join('public', local)), `${file}: public${local} is on disk`)
}

chk(pages > 600, `the site's pages are covered (${pages})`)
chk(video > 300, `the video pages are counted as such (${video})`)

if (fails) { console.log(`site og image FAIL ${fails} of ${n}`); process.exit(1) }
console.log(`site og image: ok (${pages} pages: ${video} video thumbnails and ${card} site cards, all sized and described)`)

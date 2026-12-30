#!/usr/bin/env node
/* Give every page's link preview the right picture, its real size and alt text.

   Three things this repairs, all of them metadata only:

   1. A page whose og:image is a YouTube thumbnail takes the biggest size the video
      really has (scripts/og-image-variants.json) instead of a hard-coded
      maxresdefault, and says how big it is.
   2. A page whose og:image is one of the site's own cards says how big that file
      really is (scripts/og-card-sizes.json, measured from the file header).
   3. A page whose og:image points at a file that is not in public/ is a broken
      preview: it falls back to the site card, which is what a crawler would show
      anyway, and the fallback is reported.

   ogp.me makes og:image:width, og:image:height and og:image:alt official, and says
   a page that sets og:image should set og:image:alt. alt is the page's own og:title.

   The twelve Primary 1 article pages are the reason this is a normalizer and not
   builder code: they were produced once by hand, `npm run content` never
   regenerates them, and scripts/articles/build_p1.py today drops the manifest link,
   the analytics block, the print styles and the Article JSON-LD they carry. It is
   idempotent: a page that already carries the right tags is left byte-identical. */
import fs from 'node:fs'
import path from 'node:path'

const SITE = 'https://bishoynabilanis.github.io/jessica'
const variants = JSON.parse(fs.readFileSync('scripts/og-image-variants.json', 'utf8'))
const cardSizes = JSON.parse(fs.readFileSync('scripts/og-card-sizes.json', 'utf8'))

const escapeRe = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const meta = (property, content) => `<meta property="og:image:${property}" content="${content}">`

let changed = 0
let already = 0
let skipped = 0
const broken = []
const unknown = []

function decide(url) {
  const youtube = url.match(/^https:\/\/i\.ytimg\.com\/vi\/([A-Za-z0-9_-]+)\/[a-z]+\.jpg$/)
  if (youtube) {
    const size = variants[youtube[1]]
    if (!size) return null
    return { url: `https://i.ytimg.com/vi/${youtube[1]}/${size.file}.jpg`, width: size.width, height: size.height }
  }
  if (url.startsWith(SITE + '/')) {
    const local = url.slice(SITE.length)
    const size = cardSizes[local]
    if (size) return { url, width: size.width, height: size.height }
    // A card file that is not in public/ cannot be fetched by any crawler.
    return { url: `${SITE}/og.jpg`, width: cardSizes['/og.jpg'].width, height: cardSizes['/og.jpg'].height, missing: local }
  }
  return null
}

function processPage(file) {
  let html = fs.readFileSync(file, 'utf8')

  // A half-replaced tag from an earlier build can leave "/>" as visible text right
  // after the last og:image meta. A real tag starts with "<", so this only ever
  // removes the stray.
  const cleaned = html.replace(/(<meta property="og:image:(?:width|height|alt)"[^>]*>)\s*\/?>\s*/g, '$1')
  html = cleaned

  // The whole tag, including a self-closing slash: half a tag left behind shows up
  // as text at the top of the page (Ibrahim on #462).
  const match = html.match(/<meta property="og:image" content="([^"]+)"(\s*\/?)>/)
  if (!match) return
  const [tag, url, slash] = match
  const want = decide(url)
  if (!want) { unknown.push(file); return }
  const title = (html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1] || ''
  if (want.missing) broken.push(`${file} → ${want.missing}`)

  // Keep the page's own tag style and line layout: the generators write one tag per
  // line, so joining them would rewrite 298 pages on every build (Ibrahim).
  const close = slash ? ' />' : '>'
  const after = html.slice(html.indexOf(tag) + tag.length, html.indexOf(tag) + tag.length + 1)
  const sep = after === '\n' ? '\n' : ''
  const values = { width: String(want.width), height: String(want.height), alt: title }

  let out = html
  // One set only: drop duplicates of each property, keeping the first.
  for (const property of Object.keys(values)) {
    const re = new RegExp(`<meta property="og:image:${property}" content="[^"]*"\\s*\\/?>`, 'g')
    let seen = false
    out = out.replace(re, (found) => {
      if (seen) return ''
      seen = true
      return found
    })
  }

  // Set the picture, then set or add each property, never touching the layout.
  const imageTag = `<meta property="og:image" content="${want.url}"${close}`
  out = out.replace(tag, imageTag)
  // Insert in reverse so the page ends up reading width, height, alt.
  for (const [property, value] of Object.entries(values).reverse()) {
    const re = new RegExp(`(<meta property="og:image:${property}" content=")[^"]*(")`)
    if (re.test(out)) {
      out = out.replace(re, `$1${value}$2`)
    } else {
      out = out.replace(imageTag, imageTag + sep + `<meta property="og:image:${property}" content="${value}"${close}`)
    }
  }

  // A twitter:image or a JSON-LD "image" pointing at a card that is not in public/
  // is the same broken preview, so it takes the site card too.
  out = out.replace(/<meta name="twitter:image" content="([^"]+)">/g, (whole, twitterUrl) => {
    if (!twitterUrl.startsWith(SITE + '/')) return whole
    const local = twitterUrl.slice(SITE.length)
    if (cardSizes[local]) return whole
    broken.push(`${file} → ${local} (twitter:image)`)
    return `<meta name="twitter:image" content="${SITE}/og.jpg">`
  })
  out = out.replace(/"image": "(https:\/\/bishoynabilanis\.github\.io\/jessica\/[^"]+)"/g, (whole, imageUrl) => {
    const local = imageUrl.slice(SITE.length)
    if (cardSizes[local]) return whole
    broken.push(`${file} → ${local} (schema image)`)
    return `"image": "${SITE}/og.jpg"`
  })

  if (out === html) { already++; return }
  fs.writeFileSync(file, out)
  changed++
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name === 'index.html') processPage(full)
  }
}

walk('public')

console.log(`og image: ${changed} page(s) updated, ${already} already current, ${skipped} left alone, ${unknown.length} with an image this does not own`)
for (const item of broken) console.log(`  broken card replaced with the site card: ${item}`)

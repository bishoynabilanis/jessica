#!/usr/bin/env node
/* Give the article pages no builder owns the same large preview picture.

   build_articles.py writes og:image, og:image:width, og:image:height and
   og:image:alt itself. The twelve Primary 1 pages are different: they were
   produced once by hand and `npm run content` does not regenerate them, and
   running scripts/articles/build_p1.py today drops the manifest link, the
   analytics block, the print styles and the Article JSON-LD those pages carry —
   it does not reproduce the live shape, so regenerating them is not an option.

   So this normalizer does what the other normalize-* steps do: it upgrades the
   head in place, touching only the og:image line, using the sizes recorded in
   scripts/og-image-variants.json. It is idempotent: a page already on its
   recorded size with the three tags is left byte-identical. */
import fs from 'node:fs'
import path from 'node:path'

const ART = 'public/articles'
const MAP = 'scripts/og-image-variants.json'

const variants = JSON.parse(fs.readFileSync(MAP, 'utf8'))
const escapeRe = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

let changed = 0
let already = 0
let skipped = 0

for (const entry of fs.readdirSync(ART, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue
  const file = path.join(ART, entry.name, 'index.html')
  if (!fs.existsSync(file)) continue
  const html = fs.readFileSync(file, 'utf8')

  const image = html.match(/<meta property="og:image" content="(https:\/\/i\.ytimg\.com\/vi\/([A-Za-z0-9_-]+)\/([a-z]+)\.jpg)">/)
  if (!image) continue // a hub or a review page: the site card stays as it is
  const [tag, url, id, file_name] = image
  const want = variants[id]
  if (!want) { skipped++; continue }

  const title = (html.match(/<meta property="og:title" content="([^"]*)"/) || [])[1] || ''
  const next = `<meta property="og:image" content="https://i.ytimg.com/vi/${id}/${want.file}.jpg">`
    + `<meta property="og:image:width" content="${want.width}">`
    + `<meta property="og:image:height" content="${want.height}">`
    + `<meta property="og:image:alt" content="${title}">`
  if (html.includes(next)) { already++; continue }

  // Replace the picture and its three properties, whether or not the three were there.
  const pattern = new RegExp(escapeRe(tag) + '(?:<meta property="og:image:(?:width|height|alt)"[^>]*>)*')
  const withTags = html.replace(pattern, next)
  if (withTags === html) { skipped++; continue }
  fs.writeFileSync(file, withTags)
  changed++
  if (file_name === want.file) console.log(`  ${entry.name}: added the size and alt for ${want.file}`)
}

console.log(`og image: ${changed} page(s) updated, ${already} already current, ${skipped} left alone`)

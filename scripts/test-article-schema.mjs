/**
 * Every lesson article carries an Article block with an image and an author.
 *
 * Google lists both under Recommended properties for Article structured data:
 * "There are no required properties; instead, add the properties that apply to
 * your content." A page with neither shows a plain result and tells Google
 * nothing about who wrote it.
 *
 * The p1-* pages are skipped: build_p1.py keeps their blocks by hand and is
 * out of scope here, the same split #427 used for the quiz links.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const LD = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g
const ROOT = 'public/articles'

function articleBlock(html) {
  for (const [, body] of html.matchAll(LD)) {
    let parsed
    try {
      parsed = JSON.parse(body)
    } catch {
      continue
    }
    const nodes = Array.isArray(parsed) ? parsed : [parsed]
    for (const node of nodes) {
      if (node && node['@type'] === 'Article') return node
    }
  }
  return null
}

const pages = []
for (const entry of readdirSync(ROOT)) {
  const file = join(ROOT, entry, 'index.html')
  if (!existsSync(file)) continue
  pages.push([entry, file])
}

const problems = []
let checked = 0
let skipped = 0
for (const [slug, file] of pages.sort()) {
  if (slug.startsWith('p1-')) {
    skipped += 1
    continue
  }
  const block = articleBlock(readFileSync(file, 'utf8'))
  if (!block) continue
  checked += 1
  const image = Array.isArray(block.image) ? block.image[0] : block.image
  if (typeof image !== 'string' || !/^https:\/\/[^ ]+\.(jpg|jpeg|png|webp)$/i.test(image)) {
    problems.push(`${slug}: image missing or not an absolute https image URL`)
  }
  const author = block.author
  if (!author || author['@type'] !== 'Organization' || typeof author.name !== 'string' || !author.name.trim()) {
    problems.push(`${slug}: author missing or not an Organization with a name`)
  } else if (typeof author.url !== 'string' || !author.url.startsWith('https://')) {
    problems.push(`${slug}: author url missing or not absolute`)
  }
}

if (checked === 0) problems.push('no article pages with an Article block were found')
if (problems.length) {
  console.error(`article schema: ${problems.length} problem(s) in ${checked} page(s)`)
  for (const problem of problems.slice(0, 20)) console.error('  ' + problem)
  process.exit(1)
}
console.log(`article schema: ${checked} article page(s) carry image + author (${skipped} p1 page(s) skipped)`)

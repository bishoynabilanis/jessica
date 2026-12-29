#!/usr/bin/env node
/* Which YouTube thumbnail size each article's video actually has.

   Every article page points its og:image at YouTube's hqdefault (480×360) even
   though the same video usually has maxresdefault (1280×720), and the page never
   says how big the picture is (idea 261). The builder cannot ask YouTube while it
   runs — `npm run content` has to work with no network — so this script asks once
   and records the answer in scripts/og-image-variants.json, and the builder reads
   that file.

   A size YouTube does not have answers with a tiny placeholder rather than an
   error, so a size only counts when its content-length is a real picture.

   Run it only when the article data changes:
     node scripts/og-image-variants.mjs
   It rewrites scripts/og-image-variants.json and prints a summary. */
import fs from 'node:fs'
import path from 'node:path'

const DATA = 'scripts/articles/data'
const OUT = 'scripts/og-image-variants.json'
// Biggest first. Widths and heights are YouTube's own for these sizes.
const VARIANTS = [
  ['maxresdefault', 1280, 720],
  ['sddefault', 640, 480],
  ['hqdefault', 480, 360],
]
// The placeholder YouTube serves for a size that does not exist is about 1 KB.
const REAL_PICTURE_BYTES = 3000
const CONCURRENCY = 8

const ids = [...new Set(
  fs.readdirSync(DATA).filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8')).video_id)
    .filter(Boolean),
)].sort()

async function size(url) {
  try {
    const response = await fetch(url, { method: 'HEAD' })
    if (!response.ok) return 0
    return Number(response.headers.get('content-length') || 0)
  } catch {
    return 0
  }
}

async function bestFor(id) {
  for (const [file, width, height] of VARIANTS) {
    const bytes = await size(`https://i.ytimg.com/vi/${id}/${file}.jpg`)
    if (bytes >= REAL_PICTURE_BYTES) return { file, width, height }
  }
  return null
}

const variants = {}
const missing = []
let next = 0
async function worker() {
  while (next < ids.length) {
    const id = ids[next++]
    const found = await bestFor(id)
    if (found) variants[id] = found
    else missing.push(id)
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker))

const sorted = Object.fromEntries(Object.keys(variants).sort().map((id) => [id, variants[id]]))
fs.writeFileSync(OUT, JSON.stringify(sorted, null, 2) + '\n')

const counts = {}
for (const { file } of Object.values(sorted)) counts[file] = (counts[file] || 0) + 1
console.log(`og image variants: ${Object.keys(sorted).length} video(s) → ${OUT}`)
for (const [file, count] of Object.entries(counts)) console.log(`  ${file}: ${count}`)
if (missing.length) console.log(`  no size found (left to hqdefault): ${missing.join(', ')}`)

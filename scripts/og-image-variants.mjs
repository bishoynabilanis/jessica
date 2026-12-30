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
const CONCURRENCY = 3

// Two builders make article pages: build_articles.py reads scripts/articles/data,
// and build_p1.py execs build.py, which keeps its own VID map for the twelve
// Primary 1 pages. Both sets of ids belong in the map.
const fromData = fs.readdirSync(DATA).filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8')).video_id)
// build.py's map also carries ids for pages build_articles.py now builds; only the
// twelve Primary 1 slugs are still published from build_p1.py.
const fromBuild = [...fs.readFileSync('scripts/articles/build.py', 'utf8')
  .matchAll(/'(p1-[a-z0-9-]+)': '([A-Za-z0-9_-]{11})'/g)].map((m) => m[2])
// The /watch/ pages carry the same picture in their own templates, and they are the
// biggest section of the site (196 lesson pages + 24 grammar pages).
const watch = await import('../scripts/watch-videos-data.mjs')
const fromWatch = (watch.VIDEOS || []).map((video) => video.youtubeId)
const grammar = await import('../scripts/watch-grammar-data.mjs')
const grammarRows = Object.values(grammar).flatMap((value) => Array.isArray(value) ? value : [])
const fromGrammar = grammarRows.map((row) => row && row.youtubeId)
const ids = [...new Set([...fromData, ...fromBuild, ...fromWatch, ...fromGrammar].filter(Boolean))].sort()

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
let missing = []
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

// A burst of requests makes YouTube answer some of them with nothing. Asking again
// for just the ones that came back empty tells a throttled check apart from a video
// that really has no large thumbnail.
if (missing.length) {
  await new Promise((resolve) => setTimeout(resolve, 3000))
  const again = []
  for (const id of missing) {
    const found = await bestFor(id)
    if (found) variants[id] = found
    else again.push(id)
  }
  missing = again
}

const sorted = Object.fromEntries(Object.keys(variants).sort().map((id) => [id, variants[id]]))
fs.writeFileSync(OUT, JSON.stringify(sorted, null, 2) + '\n')

const counts = {}
for (const { file } of Object.values(sorted)) counts[file] = (counts[file] || 0) + 1
console.log(`og image variants: ${Object.keys(sorted).length} video(s) → ${OUT}`)
for (const [file, count] of Object.entries(counts)) console.log(`  ${file}: ${count}`)
if (missing.length) console.log(`  no size found (left to hqdefault): ${missing.join(', ')}`)

/**
 * /learn/ counts the lessons it actually lists.
 *
 * The prep3 guide said 39 lessons while scripts/articles/data/ held 38: the
 * 39th row is a video-only lesson (the Unit 6 assessment corner) that the
 * builder only added when it was handed scripts/learn/p3_videos.json. A rebuild
 * without that flag silently dropped the row and the count fell to 38. The
 * builder now defaults to the committed file, and this test pins the count to
 * the data plus the video-only rows on disk.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

// Every /learn/<slug>/ collection: the article-data prefix it is built from and
// the video list that adds rows for lessons that have no article yet.
const COLLECTIONS = {
  'prim5-english-t1': { prefix: 'p5-t1-', videos: 'scripts/learn/learn_videos.json' },
  'prep3-english-t1': { prefix: 'p3-t1-', videos: 'scripts/learn/learn_videos.json' },
}

const dirs = readdirSync('public/learn', { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort()
assert.deepEqual(
  dirs.filter((d) => !(d in COLLECTIONS)),
  [],
  'a /learn/ collection exists that this test does not know how to count',
)

const dataFiles = readdirSync('scripts/articles/data').filter((f) => f.endsWith('.json'))
const index = readFileSync('public/learn/index.html', 'utf8')
const problems = []

for (const [slug, { prefix, videos }] of Object.entries(COLLECTIONS)) {
  const lessons = new Set()
  for (const file of dataFiles.filter((f) => f.startsWith(prefix))) {
    const d = JSON.parse(readFileSync(`scripts/articles/data/${file}`, 'utf8'))
    lessons.add(`${Number(d.unit)}-${Number(d.lesson)}`)
  }
  if (videos) {
    assert.ok(existsSync(videos), `${slug}: the video list ${videos} is missing, so the page cannot be rebuilt from source`)
  }
  for (const v of videos ? JSON.parse(readFileSync(videos, 'utf8')) : []) {
    if (v.page !== slug) continue
    const key = `${Number(v.unit ?? 0)}-${Number(v.lesson ?? 0)}`
    if (lessons.has(key)) continue
    lessons.add(key)
  }

  const page = readFileSync(`public/learn/${slug}/index.html`, 'utf8')
  const listed = (page.match(/<tr>/g) ?? []).length - 1
  if (listed !== lessons.size) {
    problems.push(`${slug}: the page lists ${listed} lessons, the data plus video-only rows has ${lessons.size}`)
  }
  const line = index.match(new RegExp(`href="${slug}/"[^<]*</a> \\((\\d+) درس\\)`))
  if (!line) problems.push(`/learn/ prints no lesson count for ${slug}`)
  else if (Number(line[1]) !== lessons.size) {
    problems.push(`${slug}: /learn/ says ${line[1]} lessons, the data plus video-only rows has ${lessons.size}`)
  }
}

assert.deepEqual(problems, [], problems.join('; '))
console.log(`learn lesson counts: ${Object.keys(COLLECTIONS).length} collections match their data`)

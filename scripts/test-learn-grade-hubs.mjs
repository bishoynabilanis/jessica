/**
 * /learn/ reaches every grade that has written explanations.
 *
 * The page promises «شروحات مجانية لكل صف وترم» and listed two ordered
 * collections, while six grades have written explanations on /articles/. A
 * parent of رابعة ابتدائي opened /learn/ and found no route to their child's
 * lessons at all. The four grades without an ordered collection now have a
 * «باقي الصفوف» line; the two that have one keep their collection link.
 *
 * Every href is resolved against /learn/'s own directory, so a link that is
 * present in the markup but points at a missing file fails.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { assertHrefResolves } from './lib/link-targets.mjs'

const PAGE = 'public/learn/index.html'
// Grades whose ordered collection lives on /learn/ itself; every other grade is
// reached through its /articles/ grade hub.
const COLLECTION = { 'grade-5': 'prim5-english-t1/', 'grade-9': 'prep3-english-t1/' }

const hubs = readdirSync('public/articles', { withFileTypes: true })
  .filter((d) => d.isDirectory() && /^(grade-\d+|primary-\d+)$/.test(d.name))
  .map((d) => d.name)
  .sort()

assert.ok(hubs.length >= 6, `expected at least 6 grade hubs under public/articles/, found ${hubs.length}`)

const html = readFileSync(PAGE, 'utf8')
const missing = []
for (const hub of hubs) {
  const href = COLLECTION[hub] ?? `../articles/${hub}/`
  if (!html.includes(`href="${href}"`)) {
    missing.push(`${hub} -> ${href}`)
    continue
  }
  assert.ok(assertHrefResolves(PAGE, href, `${hub} written explanations`))
}

assert.deepEqual(
  missing,
  [],
  `/learn/ does not reach ${missing.length} grade(s) that have written explanations: ${missing.join(', ')}`,
)
// The two ordered collections are where a student watches a whole grade in order, so
// each one names its grade's Term-1 playlist (idea 333). The ids come from
// scripts/watch-playlists.mjs, the same map the lesson pages use, so a hub and a
// lesson page can never point at different playlists for one grade.
const HUB_GRADE = { 'prim5-english-t1': 5, 'prep3-english-t1': 9 }
const mapSrc = readFileSync('scripts/watch-playlists.mjs', 'utf8')
const mapBody = /ENGLISH_PLAYLISTS_T1\s*=\s*\{([\s\S]*?)\}/.exec(mapSrc)
assert.ok(mapBody, 'scripts/watch-playlists.mjs has no ENGLISH_PLAYLISTS_T1 map')
const PLAYLIST_T1 = Object.fromEntries(
  [...mapBody[1].matchAll(/(\d+):\s*'([A-Za-z0-9_-]+)'/g)].map((m) => [Number(m[1]), m[2]]),
)
const WORDING = 'شوف فيديوهات إنجليزي الصف بالترتيب على يوتيوب'
for (const [slug, grade] of Object.entries(HUB_GRADE)) {
  const file = `public/learn/${slug}/index.html`
  assert.ok(existsSync(file), `${slug}: /learn/ hub page is missing (${file})`)
  const html = readFileSync(file, 'utf8')
  const want = PLAYLIST_T1[grade]
  assert.ok(want, `no Term-1 English playlist is mapped for grade ${grade}`)
  const lines = html.match(/class="grade-playlist"/g) ?? []
  assert.equal(lines.length, 1, `${slug}: has ${lines.length} playlist lines, expected exactly 1`)
  const ids = [...html.matchAll(/youtube\.com\/playlist\?list=([A-Za-z0-9_-]+)/g)].map((m) => m[1])
  assert.deepEqual(ids, [want], `${slug}: playlist links are ${JSON.stringify(ids)}, expected exactly [${want}]`)
  assert.ok(html.includes(WORDING), `${slug}: the playlist link does not carry the site's wording`)
}

console.log(`learn grade hubs: ${hubs.length} grades reachable from /learn/`)

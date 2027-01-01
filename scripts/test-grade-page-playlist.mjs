#!/usr/bin/env node
// The four grade pages under /welcome/grades/ that were approved for the playlist line
// must carry it, once, with the id scripts/watch-playlists.mjs maps to that grade, and
// no other grade page may carry one yet (idea 336). The map is the same one the lesson
// pages and the /learn/ hubs read, so no page can name a different playlist.
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const APPROVED = { 'primary-1': 1, 'prep-1': 7, 'prep-2': 8, 'prep-3': 9 }
const WORDING = 'شوف فيديوهات إنجليزي الصف بالترتيب على يوتيوب'
const src = readFileSync('scripts/watch-playlists.mjs', 'utf8')
const body = /ENGLISH_PLAYLISTS_T1\s*=\s*\{([\s\S]*?)\}/.exec(src)
assert.ok(body, 'scripts/watch-playlists.mjs has no ENGLISH_PLAYLISTS_T1 map')
const PLAYLIST_T1 = Object.fromEntries([...body[1].matchAll(/(\d+):\s*'([A-Za-z0-9_-]+)'/g)].map((m) => [Number(m[1]), m[2]]))

let checked = 0
for (const [slug, grade] of Object.entries(APPROVED)) {
  const file = `public/welcome/grades/${slug}/index.html`
  if (!existsSync(file)) continue
  const html = readFileSync(file, 'utf8')
  const want = PLAYLIST_T1[grade]
  assert.ok(want, `no Term-1 English playlist is mapped for grade ${grade}`)
  const ids = [...new Set([...html.matchAll(/youtube\.com\/playlist\?list=([A-Za-z0-9_-]+)/g)].map((m) => m[1]))]
  assert.deepEqual(ids, [want], `${slug}: playlist links are ${JSON.stringify(ids)}, expected only ${want}`)
  assert.ok(html.includes(WORDING), `${slug}: the playlist link does not carry the site's wording`)
  checked += 1
}

// A grade page outside the approved four must not grow the line by accident.
for (const slug of ['primary-2', 'primary-3', 'primary-4', 'primary-5', 'primary-6']) {
  const file = `public/welcome/grades/${slug}/index.html`
  if (!existsSync(file)) continue
  assert.ok(!readFileSync(file, 'utf8').includes('class="grade-playlist"'),
    `${slug}: carries a playlist line but was not approved for one`)
}
console.log(`grade pages: playlist line on ${checked} approved page(s), none elsewhere`)

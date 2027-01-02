#!/usr/bin/env node
// The four grade pages under /welcome/grades/ that were approved for the playlist line
// must carry it, once, with the id scripts/watch-playlists.mjs maps to that grade, and
// no other grade page may carry one yet (idea 336). The map is the same one the lesson
// pages and the /learn/ hubs read, so no page can name a different playlist.
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'

const APPROVED = { 'primary-1': 1, 'primary-2': 2, 'primary-4': 4, 'primary-5': 5, 'prep-1': 7, 'prep-2': 8, 'prep-3': 9 }
const WORDING = 'شوف فيديوهات إنجليزي الصف بالترتيب على يوتيوب'
const src = readFileSync('scripts/watch-playlists.mjs', 'utf8')
const body = /ENGLISH_PLAYLISTS_T1\s*=\s*\{([\s\S]*?)\}/.exec(src)
assert.ok(body, 'scripts/watch-playlists.mjs has no ENGLISH_PLAYLISTS_T1 map')
const PLAYLIST_T1 = Object.fromEntries([...body[1].matchAll(/(\d+):\s*'([A-Za-z0-9_-]+)'/g)].map((m) => [Number(m[1]), m[2]]))

let checked = 0
for (const [slug, grade] of Object.entries(APPROVED)) {
  const file = `public/welcome/grades/${slug}/index.html`
  // A missing page used to skip its own check, so deleting the page passed the guard.
  assert.ok(existsSync(file), `${slug}: grade page is missing (${file})`)
  const html = readFileSync(file, 'utf8')
  const want = PLAYLIST_T1[grade]
  assert.ok(want, `no Term-1 English playlist is mapped for grade ${grade}`)
  // Count the raw matches: deduping first would hide a line printed twice.
  const lines = html.match(/class="grade-playlist"/g) ?? []
  assert.equal(lines.length, 1, `${slug}: has ${lines.length} playlist lines, expected exactly 1`)
  const ids = [...html.matchAll(/youtube\.com\/playlist\?list=([A-Za-z0-9_-]+)/g)].map((m) => m[1])
  assert.deepEqual(ids, [want], `${slug}: playlist links are ${JSON.stringify(ids)}, expected exactly [${want}]`)
  assert.ok(html.includes(WORDING), `${slug}: the playlist link does not carry the site's wording`)
  checked += 1
}

// A grade page outside the approved four must not grow the line by accident.
for (const slug of ['primary-3', 'primary-6']) {
  const file = `public/welcome/grades/${slug}/index.html`
  assert.ok(existsSync(file), `${slug}: grade page is missing (${file})`)
  assert.ok(!readFileSync(file, 'utf8').includes('class="grade-playlist"'),
    `${slug}: carries a playlist line but its grade has no verified Term-1 playlist`)
}
// The English mirror pages (hreflang=en alternates) named no playlist and no review page
// until idea 338. Same rules there, and the line has to say the lessons are in Arabic.
const EN_APPROVED = { 'primary-1': 1, 'primary-2': 2, 'primary-4': 4, 'primary-5': 5, 'prep-1': 7, 'prep-2': 8, 'prep-3': 9 }
const EN_REVIEW = { 'primary-1': 'review-t1-primary-1', 'prep-1': 'review-t1-prep-1', 'prep-2': 'review-t1-prep-2', 'prep-3': 'review-t1-prep-3' }
const EN_WORDING = 'explained in Arabic'
let enChecked = 0
for (const [slug, grade] of Object.entries(EN_APPROVED)) {
  const file = `public/welcome/en/grades/${slug}/index.html`
  assert.ok(existsSync(file), `${slug}: English mirror page is missing (${file})`)
  const html = readFileSync(file, 'utf8')
  const want = PLAYLIST_T1[grade]
  assert.ok(want, `no Term-1 English playlist is mapped for grade ${grade}`)
  assert.equal((html.match(/class="grade-playlist"/g) ?? []).length, 1,
    `${slug} (en): expected exactly one playlist line`)
  const ids = [...html.matchAll(/youtube\.com\/playlist\?list=([A-Za-z0-9_-]+)/g)].map((m) => m[1])
  assert.deepEqual(ids, [want], `${slug} (en): playlist links are ${JSON.stringify(ids)}, expected exactly [${want}]`)
  assert.ok(html.includes(EN_WORDING), `${slug} (en): the playlist line must say the lessons are ${EN_WORDING}`)
  const review = EN_REVIEW[slug]
  if (review) {
    assert.ok(html.includes(`articles/${review}/`), `${slug} (en): missing the review link to ${review}`)
  } else {
    assert.ok(!html.includes('review-t1'), `${slug} (en): links a review page its grade does not have`)
  }
  enChecked += 1
}
for (const slug of ['primary-3', 'primary-6']) {
  const file = `public/welcome/en/grades/${slug}/index.html`
  assert.ok(existsSync(file), `${slug}: English mirror page is missing (${file})`)
  assert.ok(!readFileSync(file, 'utf8').includes('class="grade-playlist"'),
    `${slug} (en): carries a playlist line but its grade has no verified playlist`)
}
// The four review pages listed their lessons one by one and named no playlist (idea 339).
const REVIEW_PAGES = { 'review-t1-primary-1': 1, 'review-t1-prep-1': 7, 'review-t1-prep-2': 8, 'review-t1-prep-3': 9 }
let reviewChecked = 0
for (const [slug, grade] of Object.entries(REVIEW_PAGES)) {
  const file = `public/articles/${slug}/index.html`
  assert.ok(existsSync(file), `${slug}: review page is missing (${file})`)
  const html = readFileSync(file, 'utf8')
  const want = PLAYLIST_T1[grade]
  assert.ok(want, `no Term-1 English playlist is mapped for grade ${grade}`)
  assert.equal((html.match(/class="grade-playlist"/g) ?? []).length, 1,
    `${slug}: expected exactly one playlist line`)
  const ids = [...html.matchAll(/youtube\.com\/playlist\?list=([A-Za-z0-9_-]+)/g)].map((m) => m[1])
  assert.deepEqual(ids, [want], `${slug}: playlist links are ${JSON.stringify(ids)}, expected exactly [${want}]`)
  assert.ok(html.includes(WORDING), `${slug}: the playlist link does not carry the site's wording`)
  reviewChecked += 1
}
// The two lines are links like any other and need the same 44px touch target. Two shapes
// exist: the class on the paragraph (<p class="term-review"><a>) and the class on the
// anchor itself (<a class="grade-playlist">), so the CSS has to cover both, and the guard
// checks the form the page actually uses rather than just the rule text.
// A selector may sit anywhere in a selector list, so match it as one entry of the rule's
// selector list and then look for the declaration inside that rule.
const touchRule = (selector) => new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[,{][^}]*min-height:44px')
const TOUCH_SELECTORS = {
  'p.term-review': touchRule('.term-review a'),
  'p.grade-playlist': touchRule('.grade-playlist a'),
  'a.term-review': touchRule('a.term-review'),
  'a.grade-playlist': touchRule('a.grade-playlist'),
}
const TOUCH_PAGES = [
  'public/articles/review-t1-prep-3/index.html',
  'public/articles/grade-9/index.html',
  'public/articles/p1-t1-u1-l1/index.html',
  'public/learn/prep3-english-t1/index.html',
  'public/watch/p3-t1-u1-l1/index.html',
  'public/watch/index.html',
  'public/welcome/grades/prep-1/index.html',
  'public/welcome/en/grades/prep-1/index.html',
  'public/welcome/topics/index.html',
]
for (const file of TOUCH_PAGES) {
  assert.ok(existsSync(file), `${file} is missing`)
  const html = readFileSync(file, 'utf8')
  const css = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('')
  for (const [shape, re] of Object.entries(TOUCH_SELECTORS)) {
    const cls = shape.split('.')[1]
    const tag = shape.split('.')[0]
    if (!html.includes(`<${tag} class="${cls}"`)) continue
    assert.ok(re.test(css), `${file}: <${tag} class="${cls}"> has no 44px touch target rule`)
  }
}
console.log(`grade pages: playlist line on ${checked} approved page(s), none elsewhere; English mirrors: ${enChecked} page(s) checked; review pages: ${reviewChecked} page(s) checked; touch target checked on ${TOUCH_PAGES.length} pages`)

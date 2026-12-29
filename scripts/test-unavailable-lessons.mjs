// Guards the honest unavailable state: a lesson whose video is not publicly
// playable keeps its page and URL, shows the notice instead of a silent player,
// is labelled in the index, and keeps its sitemap URL without a video entry.
//
// The rule reads the data, so it follows the entries themselves: whatever is
// marked unavailable gets this treatment, and nothing else is affected.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { VIDEOS } from './watch-videos-data.mjs'
import { HELD_LESSONS } from './held-lessons.mjs'
import { subjectDestination } from './subject-links.mjs'
import { readSitemapXml } from './sitemap-files.mjs'
import { runGenerator } from './lib/run-generator.mjs'

runGenerator('scripts/generate-watch.mjs')

const index = readFileSync('public/watch/index.html', 'utf8')
const sitemap = readSitemapXml()
const unavailable = VIDEOS.filter((v) => v.unavailable)

// The data may legitimately hold no unavailable lesson: every lesson then has a
// publicly playable video. The page-level checks below then have nothing to read,
// so the guard verifies the generator still renders the notice branch instead.
if (!unavailable.length) {
  const generator = readFileSync('scripts/generate-watch.mjs', 'utf8')
  console.log('unavailable-lessons: no lesson is marked unavailable; the notice branch is checked against the generator code only')
  assert.ok(
    generator.includes('if (video.unavailable) return renderUnavailablePage(video)'),
    'no lesson is marked unavailable and the generator lost its notice branch',
  )
}

// Two honest reasons a page has no video, and no third: the video exists but is
// proven unplayable (the held evidence list), or the lesson has no video at all.
// Silently dropping either flag would otherwise pass every page-level check below.
for (const v of unavailable) {
  assert.ok(
    HELD_LESSONS.has(v.id) || !v.youtubeId,
    `${v.id}: unavailable but neither held nor video-less`,
  )
}
for (const id of HELD_LESSONS) {
  assert.ok(
    unavailable.some((v) => v.id === id),
    `${id}: in the held evidence list but no longer an unavailable page`,
  )
}

for (const v of unavailable) {
  const page = `public/watch/${v.id}/index.html`
  assert.ok(existsSync(page), `${v.id}: page missing - the URL must survive`)
  const html = readFileSync(page, 'utf8')
  assert.ok(!/<iframe/i.test(html), `${v.id}: still embeds a player`)
  if (v.youtubeId) assert.ok(!html.includes(v.youtubeId), `${v.id}: leaks the unavailable video id into the page`)
  assert.match(html, /مش متاح للمشاهدة هنا حاليًا/, `${v.id}: no unavailable notice for the reader`)
  assert.match(html, new RegExp(`<link rel="canonical" href="[^"]*/watch/${v.id}/"`), `${v.id}: canonical changed`)

  assert.match(index, new RegExp(`data-slug="${v.id}"[^>]*>[\\s\\S]{0,400}?\\(الفيديو غير متاح\\)`), `${v.id}: index row is not labelled`)

  // With no video to watch, the page offers the book for the same subject and
  // grade - and only when that subject page really exists. The guard is the
  // filesystem check in subject-links.mjs, so it is exercised here, not assumed.
  const dest = subjectDestination(v.grade, v.subject)
  if (dest) {
    const href = new RegExp(`<p class="subject-book"><a href="[^"]*/welcome/grades/${dest.slug}/${dest.subject}/">`)
    assert.match(html, href, `${v.id}: no subject-book link to ${dest.slug}/${dest.subject}`)
    assert.ok(
      existsSync(`public/welcome/grades/${dest.slug}/${dest.subject}/index.html`),
      `${v.id}: links to a subject page that does not exist`,
    )
  } else {
    assert.ok(!html.includes('class="subject-book"'), `${v.id}: links to a subject page that is not built`)
  }

  const block = sitemap.match(new RegExp(`<url>\\s*<loc>[^<]*/watch/${v.id}/</loc>[\\s\\S]*?</url>`))
  assert.ok(block, `${v.id}: URL dropped from the sitemap`)
  assert.ok(!block[0].includes('<video:video>'), `${v.id}: sitemap still advertises the video`)
}

// The guard must be a real check, not a mapping: with no subject page on disk,
// a supported subject still yields no link.
assert.equal(subjectDestination(8, 'english', 'public/does-not-exist'), null, 'subject guard no longer checks the filesystem')
// Nothing else may lose its video entry: every other lesson keeps one, and the
// grammar and extra-explanation videos under /watch/grammar/ add their own.
const available = VIDEOS.filter((v) => !v.unavailable)
const grammarEntries = (sitemap.match(/<loc>[^<]*\/watch\/grammar\/[a-z0-9-]+\/</g) || []).length
const withVideo = (sitemap.match(/<video:video>/g) || []).length
assert.equal(
  withVideo,
  available.length + grammarEntries,
  `sitemap video entries ${withVideo} != ${available.length} playable lessons + ${grammarEntries} grammar pages`,
)

console.log(`unavailable lessons: ok (${unavailable.length} page(s) notice + labelled + URL kept without a video entry, ${withVideo} playable entries intact)`)

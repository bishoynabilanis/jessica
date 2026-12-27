// Every row on /watch/ says how long its lesson runs, and the number comes from the
// entry's own durationSec - never from a guess. A row whose entry has no verified
// duration shows no badge at all, rather than a made-up one.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { VIDEOS } from './watch-videos-data.mjs'
import { durationLabel } from './watch-duration-label.mjs'

const html = readFileSync(new URL('../public/watch/index.html', import.meta.url), 'utf8')

const rows = [...html.matchAll(/<li [^>]*data-slug="([^"]+)"[^>]*>(.*?)<\/li>/g)]
assert.ok(rows.length > 0, 'the index has lesson rows')

let withBadge = 0
for (const [, slug, inner] of rows) {
  const video = VIDEOS.find((v) => v.id === slug)
  assert.ok(video, `${slug}: the row matches an entry in watch-videos-data.mjs`)
  const badge = inner.match(/^<span class="dur">([^<]+)<\/span> /)
  if (!Number.isInteger(video.durationSec)) {
    assert.equal(badge, null, `${slug}: no badge without a verified duration`)
    continue
  }
  assert.ok(badge, `${slug}: the row shows its length`)
  assert.equal(badge[1], durationLabel(video.durationSec), `${slug}: ${badge[1]} is the entry's own duration`)
  withBadge += 1
}

assert.ok(withBadge > 100, `most rows carry a length (${withBadge})`)
console.log(`watch durations: ok (${withBadge} badge(s) of ${rows.length} row(s), Arabic-Indic digits, plural forms)`)

// Guards two opposite mistakes in the subject-page lesson disclosure:
// promoting a lesson we have explicitly held, and hiding an approved playable one.
//
// A held lesson (scripts/held-lessons.mjs) is never promoted: its whole group gets
// no disclosure, because promoting part of an unverified set is worse than keeping
// the three-lesson preview. Every group with no held lesson and more than three
// lessons must still show the rest, so an approved lesson cannot silently vanish.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { HELD_LESSONS } from './held-lessons.mjs'
import { VIDEOS } from './watch-videos-data.mjs'
import { runGenerator } from './lib/run-generator.mjs'

const known = new Set(VIDEOS.map((v) => v.id))
for (const id of HELD_LESSONS) assert.ok(known.has(id), `held lesson ${id} is not a known video`)

runGenerator('scripts/generate-subjects.mjs')

const pages = execFileSync('sh', ['-c', 'ls public/welcome/grades/*/*/index.html'], { encoding: 'utf8' })
  .trim().split('\n').filter(Boolean)

let disclosed = 0
for (const file of pages) {
  const html = readFileSync(file, 'utf8')
  const section = html.match(/<section class="units watch-links">[\s\S]*?<\/section>/)
  if (!section) continue
  const ids = [...section[0].matchAll(/\/watch\/([a-z0-9-]+)\//g)].map((m) => m[1])
  const held = ids.filter((id) => HELD_LESSONS.has(id))
  const details = section[0].match(/<details class="watch-more">[\s\S]*?<\/details>/)

  if (held.length) {
    assert.equal(details, null, `${file}: promotes a held group (${held.join(', ')})`)
    continue
  }
  if (ids.length <= 3) {
    assert.equal(details, null, `${file}: disclosure with nothing left to show`)
    continue
  }
  assert.ok(details, `${file}: ${ids.length} lessons but no disclosure - an approved lesson is hidden`)
  const inDetails = [...details[0].matchAll(/\/watch\/([a-z0-9-]+)\//g)].map((m) => m[1])
  assert.equal(inDetails.length, ids.length - 3, `${file}: disclosure should hold ${ids.length - 3} lessons, holds ${inDetails.length}`)
  assert.equal(new Set(inDetails).size, inDetails.length, `${file}: duplicate lesson inside the disclosure`)
  for (const id of inDetails) assert.ok(!HELD_LESSONS.has(id), `${file}: promoted held lesson ${id}`)
  disclosed++
}

assert.ok(disclosed > 0, 'no page discloses its remaining lessons - the rule would hide everything')
console.log(`held lessons: ok (${HELD_LESSONS.size} held, ${disclosed} page(s) disclose only approved lessons)`)

// Guards the prev/next chain: a step must always land on a lesson that plays.
//
// The chain is built from the video data order, and a lesson waiting for its
// video keeps its page but has nothing to watch. Stepping a reader onto that
// page is a dead end, so the chain steps over it — and the flag it steps over is
// the same `unavailable` the page itself reads to show its pre-publish notice,
// so the two can never disagree.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { VIDEOS } from './watch-videos-data.mjs'
import { runGenerator } from './lib/run-generator.mjs'

runGenerator('scripts/generate-watch.mjs')

const unavailable = new Set(VIDEOS.filter((v) => v.unavailable).map((v) => v.id))
// The data may legitimately hold no unavailable lesson: every page then has a
// video to play, and the skip rule below has nothing to step over. The rule must
// still exist in the generator, so the guard checks the code instead of the data.
if (unavailable.size === 0) {
  const generator = readFileSync('scripts/generate-watch.mjs', 'utf8')
  console.log('next-live: no lesson is marked unavailable; the skip rule is checked against the generator code only')
  assert.ok(
    generator.includes('if (video.unavailable) return renderUnavailablePage(video)'),
    'no lesson is marked unavailable and the generator lost its unavailable branch',
  )
  assert.ok(
    generator.includes('return target.unavailable ? undefined : target'),
    'no lesson is marked unavailable and the generator lost its skip rule',
  )
}

const steps = []
let livePages = 0
for (const video of VIDEOS) {
  const page = `public/watch/${video.id}/index.html`
  if (!existsSync(page)) continue
  if (!video.unavailable) livePages += 1
  const html = readFileSync(page, 'utf8')
  for (const match of html.matchAll(/href="\.\.\/([a-z0-9-]+)\/">الفيديو (السابق|التالي)/g)) {
    steps.push({ from: video.id, to: match[1], dir: match[2] })
  }
}

assert.ok(livePages > 0, 'no live lesson page was generated')
assert.ok(steps.length > 0, 'no prev/next step was generated - the rule would never run')

const byId = new Map(VIDEOS.map((v) => [v.id, v]))
for (const step of steps) {
  assert.ok(
    !unavailable.has(step.to),
    `${step.from} steps ${step.dir} onto ${step.to}, which has no video to watch`,
  )
  // Stepping over a held block must not drop the reader into another grade.
  const from = byId.get(step.from)
  const to = byId.get(step.to)
  assert.ok(
    Number(from.grade) === Number(to.grade) && String(from.subject) === String(to.subject),
    `${step.from} steps ${step.dir} into ${step.to}, which is another grade or subject`,
  )
  // An opener opens its unit: stepping back from it must leave the unit, never
  // land on a lesson of the same unit that the opener is supposed to precede.
  if (from.navFirst && step.dir === 'السابق') {
    assert.ok(
      Number(to.unit) !== Number(from.unit) || String(to.subject) !== String(from.subject),
      `${step.from} is a unit opener but its previous step is ${step.to}, another page of the same unit`,
    )
  }
}

console.log(`watch prev/next: ${steps.length} step(s) checked, none lands on an unavailable lesson`)

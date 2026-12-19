// A review lesson has no unit number. Its page must say «مراجعة N», never
// «الوحدة null», and a numbered lesson must keep exactly «الوحدة N».
import assert from 'node:assert/strict'
import { unitLabel } from './watch-labels.mjs'
import { VIDEOS } from './watch-videos-data.mjs'

assert.equal(unitLabel({ id: 'x', unit: 1, lesson: 1 }), 'الوحدة 1')
assert.equal(unitLabel({ id: 'x', unit: 12, lesson: 3 }), 'الوحدة 12')
assert.equal(unitLabel({ id: 'x', review: 1, lesson: 1 }), 'مراجعة 1')
assert.equal(unitLabel({ id: 'x', review: 2, lesson: 4 }), 'مراجعة 2')
assert.equal(unitLabel({ id: 'x', review: 1 }), 'مراجعة 1', 'a review needs no unit')
assert.throws(() => unitLabel({ id: 'x' }), /needs a unit number or a review number/)
assert.throws(() => unitLabel({ id: 'x', unit: null }), /needs a unit number or a review number/)
assert.throws(() => unitLabel({ id: 'x', review: 0 }), /invalid review number/)
assert.throws(() => unitLabel({ id: 'x', review: 1.5 }), /invalid review number/)

for (const v of VIDEOS) {
  const label = unitLabel(v)
  assert.match(label, /^(الوحدة \d+|مراجعة \d+)$/, `${v.id}: ${label}`)
  assert.ok(!label.includes('null'), `${v.id}: ${label}`)
}

console.log(`test-review-labels: ok (${VIDEOS.length} entries)`)

// A review lesson has no unit number. Its page must say «مراجعة N», never
// «الوحدة null», and a numbered lesson must keep exactly «الوحدة N».
import assert from 'node:assert/strict'
import { unitLabel, lessonTitle } from './watch-labels.mjs'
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
  assert.match(label, /^(الوحدة \d+|مراجعة \d+( · بعد الوحدة \d+)?)$/, `${v.id}: ${label}`)
  assert.ok(!label.includes('null'), `${v.id}: ${label}`)
}

assert.equal(lessonTitle({ id: 'x', review: 1, titleAr: 'مراجعة 1 - الدرس الأول' }), 'الدرس الأول')
assert.equal(lessonTitle({ id: 'x', review: 2, titleAr: 'مراجعة 2: الدرس التاني' }), 'الدرس التاني')
assert.equal(lessonTitle({ id: 'x', review: 1, titleAr: 'مراجعة 2 - الدرس' }), 'مراجعة 2 - الدرس', 'only its own review number')
assert.equal(lessonTitle({ id: 'x', unit: 1, titleAr: 'مراجعة 1 - الدرس' }), 'مراجعة 1 - الدرس', 'numbered lessons keep their title')

console.log(`test-review-labels: ok (${VIDEOS.length} entries)`)

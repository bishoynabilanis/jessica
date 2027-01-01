#!/usr/bin/env node
// The term reviews sit inside the book, not at the end of the year: Review 1
// follows Unit 3 (prep 1: p. 55, prep 3: pp. 55-58) and Review 2 follows Unit 6
// (prep 1: p. 101, prep 3: pp. 100-101). The data stores them as units 8 and 9,
// so the automatic chain runs them ahead of every lesson in prep 1 and behind
// every lesson in prep 3, and the lesson that leads into a review never reaches
// it. These are the steps the book order requires; a page names both sides
// explicitly because an explicit neighbour replaces the automatic pair.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { runGenerator } from './lib/run-generator.mjs'

runGenerator('scripts/generate-watch.mjs')

const EXPECT = [
  // prep 1 (grade 7)
  ['pr1-t1-u1-l1', null, 'pr1-t1-u1-l2'],
  ['pr1-t1-u3-l6', 'pr1-t1-u3-l5', 'pr1-t1-r1-l1'],
  ['pr1-t1-r1-l1', 'pr1-t1-u3-l6', 'pr1-t1-r1-l2'],
  ['pr1-t1-r1-l2', 'pr1-t1-r1-l1', 'pr1-t1-u4-l1'],
  ['pr1-t1-u4-l1', 'pr1-t1-r1-l2', 'pr1-t1-u4-l2'],
  ['pr1-t1-u6-l6', 'pr1-t1-u6-l5', 'pr1-t1-r2-l1'],
  ['pr1-t1-r2-l1', 'pr1-t1-u6-l6', 'pr1-t1-r2-l2'],
  ['pr1-t1-r2-l2', 'pr1-t1-r2-l1', null],
  // prep 2 (grade 8): Review 1 is one video for the whole review (pp. 55-57);
  // Review 2 Lesson 1 is the only Review 2 video published so far.
  ['pr2-t1-u3-self', 'pr2-t1-u3-assess', 'pr2-t1-r1-l1'],
  ['pr2-t1-r1-l1', 'pr2-t1-u3-self', 'pr2-t1-u4-l1'],
  ['pr2-t1-u4-l1', 'pr2-t1-r1-l1', 'pr2-t1-u4-l2'],
  ['pr2-t1-u6-assess', 'pr2-t1-u6-l6', 'pr2-t1-r2-l1'],
  ['pr2-t1-r2-l1', 'pr2-t1-u6-assess', null],
  // prep 3 (grade 9)
  ['p3-t1-u3-l7', 'p3-t1-u3-l6', 'p3-t1-r1-l1'],
  ['p3-t1-r1-l1', 'p3-t1-u3-l7', 'p3-t1-r1-l2'],
  ['p3-t1-r1-l3', 'p3-t1-r1-l2', 'p3-t1-u4-l1'],
  ['p3-t1-u4-l1', 'p3-t1-r1-l3', 'p3-t1-u4-l2'],
  ['p3-t1-u6-l7', 'p3-t1-u6-l6', 'p3-t1-r2-l1'],
  ['p3-t1-r2-l1', 'p3-t1-u6-l7', 'p3-t1-r2-l2'],
  ['p3-t1-r2-l3', 'p3-t1-r2-l2', null],
]

const problems = []
for (const [id, prev, next] of EXPECT) {
  const page = `public/watch/${id}/index.html`
  if (!existsSync(page)) {
    problems.push(`${id}: page missing`)
    continue
  }
  const html = readFileSync(page, 'utf8')
  const got = {}
  for (const m of html.matchAll(/href="\.\.\/([a-z0-9-]+)\/">الفيديو (السابق|التالي)/g)) {
    got[m[2] === 'السابق' ? 'prev' : 'next'] = m[1]
  }
  const seenPrev = got.prev ?? null
  const seenNext = got.next ?? null
  if (seenPrev !== prev) problems.push(`${id}: previous is ${seenPrev ?? 'none'}, expected ${prev ?? 'none'}`)
  if (seenNext !== next) problems.push(`${id}: next is ${seenNext ?? 'none'}, expected ${next ?? 'none'}`)
}
if (problems.length) {
  console.error(`term-review chain: ${problems.length} problem(s)`)
  for (const p of problems) console.error('  ' + p)
  process.exit(1)
}
console.log(`term-review chain: ${EXPECT.length} steps match the book order`)

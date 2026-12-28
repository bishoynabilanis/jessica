/**
 * Proves scripts/add-org-sameas.mjs adds nothing but the Organization sameAs.
 *
 * It snapshots every JSON-LD block in the built site, runs the step exactly as
 * `npm run content` does, and then requires two things for every Organization
 * node: both site profiles are on it, and the only difference from the snapshot
 * is that sameAs. A node the step skipped, a field it rewrote, a list it reordered
 * or an entry it dropped all show up as a failure here.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { SAME_AS, htmlFiles, isOrganization } from './add-org-sameas.mjs'

const LD = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g

function blocksOf(file) {
  const html = readFileSync(file, 'utf8')
  const out = []
  for (const match of html.matchAll(LD)) {
    try {
      out.push(JSON.parse(match[1]))
    } catch {
      out.push(null)
    }
  }
  return out
}

function deepEqual(a, b) {
  if (a === b) return true
  if (typeof a !== typeof b) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((item, index) => deepEqual(item, b[index]))
  }
  if (a && b && typeof a === 'object') {
    const keys = Object.keys(a)
    if (keys.length !== Object.keys(b).length) return false
    return keys.every((key) => Object.hasOwn(b, key) && deepEqual(a[key], b[key]))
  }
  return false
}

const files = htmlFiles('public')
if (!files.length) {
  console.error('FAIL no pages found: run npm run content first')
  process.exit(1)
}
const before = new Map(files.map((file) => [file, blocksOf(file)]))
execFileSync(process.execPath, ['scripts/add-org-sameas.mjs'], { stdio: 'pipe' })

const failures = []
let blocks = 0
let orgs = 0
for (const file of files) {
  const after = blocksOf(file)
  const was = before.get(file)
  if (after.length !== was.length) {
    failures.push(`${file}: JSON-LD block count changed`)
    continue
  }
  after.forEach((shipped, index) => {
    blocks += 1
    if (!shipped) {
      failures.push(`${file}: JSON-LD does not parse`)
      return
    }
    const original = was[index]
    const walk = (node, originalNode) => {
      if (Array.isArray(node)) {
        node.forEach((item, i) => walk(item, originalNode?.[i]))
        return
      }
      if (!node || typeof node !== 'object') return
      if (isOrganization(node)) {
        orgs += 1
        const list = Array.isArray(node.sameAs) ? node.sameAs : [node.sameAs]
        for (const url of SAME_AS) {
          if (!list.includes(url)) failures.push(`${file}: Organization is missing ${url}`)
        }
        // The contract, written here independently of the step: the node as it was,
        // with both profile URLs present in sameAs and nothing else touched.
        const expected = structuredClone(originalNode ?? {})
        const had = Array.isArray(expected.sameAs)
          ? expected.sameAs
          : expected.sameAs === undefined
            ? []
            : [expected.sameAs]
        const want = [...had]
        for (const url of SAME_AS) if (!want.includes(url)) want.push(url)
        expected.sameAs = want
        if (!deepEqual(node, expected)) failures.push(`${file}: the step changed more than sameAs`)
      }
      Object.keys(node).forEach((key) => walk(node[key], originalNode?.[key]))
    }
    walk(shipped, original)
  })
}

if (!blocks) failures.push('no JSON-LD blocks found')
if (!orgs) failures.push('no Organization node found in the built site')
if (failures.length) {
  for (const failure of [...new Set(failures)].slice(0, 20)) console.error('FAIL', failure)
  console.error(`org sameAs test: ${failures.length} failure(s)`)
  process.exit(1)
}
console.log(`org sameAs test: ${orgs} Organization node(s) across ${blocks} JSON-LD block(s), sameAs is the only change`)

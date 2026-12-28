/**
 * Proves scripts/add-org-sameas.mjs changes nothing but the Organization sameAs.
 *
 * For every Organization node in the built site it removes the two site URLs from
 * that node's sameAs (dropping the key when nothing is left), runs the step on the
 * result, and requires the outcome to equal what the page ships. Anything the step
 * did beyond adding those two URLs, or any URL it lost that was already there,
 * shows up as a difference here.
 */
import { readFileSync } from 'node:fs'
import { SAME_AS, addToNode, htmlFiles, isOrganization } from './add-org-sameas.mjs'

const LD = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g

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

let blocks = 0
let orgs = 0
const failures = []
for (const file of htmlFiles('public')) {
  const html = readFileSync(file, 'utf8')
  for (const match of html.matchAll(LD)) {
    let shipped
    try {
      shipped = JSON.parse(match[1])
    } catch {
      failures.push(`${file}: JSON-LD does not parse`)
      continue
    }
    blocks += 1
    const check = (node) => {
      if (Array.isArray(node)) return node.forEach(check)
      if (!node || typeof node !== 'object') return
      if (isOrganization(node)) {
        orgs += 1
        const list = Array.isArray(node.sameAs) ? node.sameAs : node.sameAs === undefined ? [] : [node.sameAs]
        for (const url of SAME_AS) {
          if (!list.includes(url)) failures.push(`${file}: Organization is missing ${url}`)
        }
        const without = structuredClone(node)
        const rest = list.filter((url) => !SAME_AS.includes(url))
        if (rest.length) without.sameAs = rest
        else delete without.sameAs
        addToNode(without)
        if (!deepEqual(without, node)) failures.push(`${file}: the step changed more than sameAs`)
      }
      Object.values(node).forEach(check)
    }
    check(shipped)
  }
}

if (!blocks) failures.push('no JSON-LD blocks found: run npm run content first')
if (!orgs) failures.push('no Organization node found in the built site')
if (failures.length) {
  for (const failure of [...new Set(failures)].slice(0, 20)) console.error('FAIL', failure)
  console.error(`org sameAs test: ${failures.length} failure(s)`)
  process.exit(1)
}
console.log(`org sameAs test: ${orgs} Organization node(s) across ${blocks} JSON-LD block(s), sameAs is the only change`)

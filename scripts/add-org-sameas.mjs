/**
 * Adds the site's own profiles to every Organization node in the structured data.
 *
 * The Organization objects are written by nine different generators (the Python
 * article builders, the watch grammar pages, features, guides, quiz and topics),
 * and only the welcome page carried a sameAs list. schema.org uses sameAs to say
 * which external profiles belong to the same entity, so every Organization node
 * should point at the channel and the Facebook page.
 *
 * One step here keeps the list in one place instead of nine, and it is idempotent:
 * a page whose Organization nodes already carry both URLs is left untouched.
 * scripts/test-org-sameas.mjs proves the only change it makes is that sameAs.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const SAME_AS = [
  'https://www.youtube.com/@JessicaEduEG',
  'https://www.facebook.com/profile.php?id=61597390977074',
]

const LD = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g

export function isOrganization(node) {
  const type = node && node['@type']
  return type === 'Organization' || (Array.isArray(type) && type.includes('Organization'))
}

/** Merges SAME_AS into one node's sameAs list. Returns whether anything changed. */
export function addToNode(node) {
  if (!isOrganization(node)) return false
  const current = node.sameAs === undefined ? [] : Array.isArray(node.sameAs) ? node.sameAs : [node.sameAs]
  const merged = [...current]
  let changed = false
  for (const url of SAME_AS) {
    if (!merged.includes(url)) {
      merged.push(url)
      changed = true
    }
  }
  if (changed) node.sameAs = merged
  return changed
}

/** Walks one parsed JSON-LD document and reports whether it changed. */
export function addEverywhere(value) {
  let changed = false
  const visit = (node) => {
    if (Array.isArray(node)) {
      for (const item of node) visit(item)
      return
    }
    if (!node || typeof node !== 'object') return
    if (addToNode(node)) changed = true
    for (const key of Object.keys(node)) visit(node[key])
  }
  visit(value)
  return changed
}

export function htmlFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) htmlFiles(path, out)
    else if (entry.endsWith('.html')) out.push(path)
  }
  return out
}

function main() {
  let touched = 0
  let nodes = 0
  for (const file of htmlFiles('public')) {
    const html = readFileSync(file, 'utf8')
    let changed = false
    const next = html.replace(LD, (block, body) => {
      let parsed
      try {
        parsed = JSON.parse(body)
      } catch {
        return block
      }
      if (!addEverywhere(parsed)) return block
      changed = true
      return `<script type="application/ld+json">\n${JSON.stringify(parsed, null, 2)}\n</script>`
    })
    if (!changed) continue
    writeFileSync(file, next)
    touched += 1
    nodes += (next.match(/"sameAs"/g) ?? []).length
  }
  console.log(`org sameAs: ${touched} page(s) updated`)
}

if (process.argv[1] && process.argv[1].endsWith('add-org-sameas.mjs')) main()

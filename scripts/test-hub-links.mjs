#!/usr/bin/env node
// Every link on a generated hub page must resolve to a file in the build. A hub
// is assembled from a list of (href, text) pairs, and one missing path segment
// sends a reader to /articles/watch/<lesson>/ — a 404 that no other check sees.
// The pages are generated, so this runs on the build output, not on the source.
import fs from 'node:fs'
import path from 'node:path'

const root = 'public'
const hubs = ['articles/index.html', 'articles/grade-7/index.html', 'articles/grade-8/index.html',
  'articles/grade-9/index.html', 'articles/primary-1/index.html', 'watch/index.html']

let checked = 0
const dead = []
for (const rel of hubs) {
  const file = path.join(root, rel)
  if (!fs.existsSync(file)) { dead.push(`${rel}: page missing`); continue }
  const html = fs.readFileSync(file, 'utf8')
  const dir = path.dirname(file)
  for (const m of html.matchAll(/href="([^"#:]+)(?:#[^"]*)?"/g)) {
    const href = m[1]
    if (!href || href.startsWith('//') || href.startsWith('mailto:')) continue
    const target = path.resolve(dir, href)
    if (!target.startsWith(path.resolve(root))) continue
    // The site root is the app shell, which the deploy build writes into public/;
    // it does not exist in a bare checkout, so a link to it is not a dead link.
    if (target === path.resolve(root)) { checked += 1; continue }
    const ok = fs.existsSync(target) && (fs.statSync(target).isFile() || fs.existsSync(path.join(target, 'index.html')))
    checked += 1
    if (!ok) dead.push(`${rel} -> ${href}`)
  }
}

if (dead.length) {
  for (const d of dead.slice(0, 20)) console.error(`FAIL dead link ${d}`)
  console.error(`${dead.length} dead link(s) across ${hubs.length} hub pages`)
  process.exit(1)
}
console.log(`hub links: ${checked} internal links across ${hubs.length} hub pages all resolve`)

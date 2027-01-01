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

// A dead-link sweep cannot see a line that is simply gone: a hub that lost its
// term-review line has no broken link, it has no link at all, and the sweep above
// stays green. Pin the presence and the destination here, on the build output, so
// the line disappearing from the generator fails a check instead of shipping
// (idea 317, Ibrahim's review of #491).
const REVIEW_HUB = {
  'articles/grade-7/index.html': 'review-t1-prep-1',
  'articles/grade-8/index.html': 'review-t1-prep-2',
  'articles/grade-9/index.html': 'review-t1-prep-3',
  'articles/primary-1/index.html': 'review-t1-primary-1',
}
const unreviewed = []
for (const [rel, slug] of Object.entries(REVIEW_HUB)) {
  const file = path.join(root, rel)
  if (!fs.existsSync(file)) { unreviewed.push(`${rel}: page missing`); continue }
  const html = fs.readFileSync(file, 'utf8')
  if (!html.includes('class="term-review"')) unreviewed.push(`${rel}: no term-review line`)
  if (!html.includes(`href="../../articles/${slug}/"`)) unreviewed.push(`${rel}: term-review does not link ${slug}`)
}
const learnIndex = path.join(root, 'learn/index.html')
if (!fs.existsSync(learnIndex)) {
  unreviewed.push('learn/index.html: page missing')
} else {
  const html = fs.readFileSync(learnIndex, 'utf8')
  if (!html.includes('class="term-review"')) unreviewed.push('learn/index.html: no term-review line')
  for (const slug of Object.values(REVIEW_HUB)) {
    if (!html.includes(`href="../articles/${slug}/"`)) unreviewed.push(`learn/index.html: missing ${slug}`)
  }
}
if (unreviewed.length) {
  for (const u of unreviewed) console.error(`FAIL term-review ${u}`)
  console.error(`${unreviewed.length} missing term-review link(s)`)
  process.exit(1)
}

if (dead.length) {
  for (const d of dead.slice(0, 20)) console.error(`FAIL dead link ${d}`)
  console.error(`${dead.length} dead link(s) across ${hubs.length} hub pages`)
  process.exit(1)
}
console.log(`hub links: ${checked} internal links across ${hubs.length} hub pages all resolve; the four grade hubs and /learn/ carry their term-review links`)

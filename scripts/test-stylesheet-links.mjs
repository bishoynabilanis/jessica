// Every <link rel="stylesheet"> a built page emits must resolve to a file that
// exists in public/. A page whose stylesheet path is wrong still renders when
// its CSS is inline, so nothing else notices the 404 (idea: style.css path check).
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, posix, normalize } from 'node:path'
import assert from 'node:assert'

const ROOT = 'public'
const pages = []
function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry)
    const st = statSync(p)
    if (st.isDirectory()) walk(p)
    else if (entry === 'index.html') pages.push(p)
  }
}
walk(ROOT)

let links = 0
let external = 0
const broken = []
for (const page of pages) {
  const html = readFileSync(page, 'utf8')
  const base = posix.dirname('/' + page.slice(ROOT.length + 1).split('\\').join('/'))
  for (const m of html.matchAll(/<link\b[^>]*>/g)) {
    const tag = m[0]
    if (!/\brel=(["'])stylesheet\1/.test(tag)) continue
    const href = tag.match(/\bhref=(["'])([^"']+)\1/)?.[2]
    if (!href) continue
    links++
    if (/^(https?:)?\/\//.test(href)) {
      external++
      continue
    }
    const target = posix.normalize(posix.join(base, href))
    const file = join(ROOT, target.replace(/^\//, ''))
    if (!existsSync(file)) broken.push(`${page}: href="${href}" resolves to ${target}, which is not in ${ROOT}/`)
  }
}

assert.ok(pages.length > 0, 'no built pages found - run npm run content first')
assert.deepStrictEqual(broken, [], `stylesheet links that do not resolve:\n${broken.join('\n')}`)
console.log(`stylesheet links: ok (${pages.length} page(s), ${links} link(s), ${external} external)`)

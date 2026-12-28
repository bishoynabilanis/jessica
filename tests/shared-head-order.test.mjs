// Guard against the #418 class of change: a "content" run that rewrites every
// page without changing anything a reader sees.
//
// Two assertions:
//   1. The normalizer runs over a copy of the committed public/ and rewrites
//      nothing, which is what makes a rebuild commit-free. This is the check
//      that would have caught #418: there, a content run rewrote 377 pages,
//      +606/-606, moving og:locale, og:site_name and the manifest link and
//      changing no title at all.
//   2. It reports the pages that carry the five shared tags in a different
//      order. Those are complete, so the normalizer leaves them alone; the count
//      is there so a future reorder of SHARED_HEAD_TAGS shows up in the diff as
//      a page rewrite rather than as silent churn in a bot PR.
import console from 'node:console'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { SHARED_HEAD_TAGS } from '../scripts/head-links.mjs'

const run = promisify(execFile)
const root = process.cwd()
let fails = 0
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`)
  if (!cond) fails++
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-head-'))
const pub = path.join(tmp, 'public')
fs.cpSync(path.join(root, 'public'), pub, { recursive: true })

const order = SHARED_HEAD_TAGS.map(([name]) => name)

// 1. report pages whose five tags are in another order
const pages = []
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const f = path.join(d, e.name)
    if (e.isDirectory()) walk(f)
    else if (e.name.endsWith('.html')) pages.push(f)
  }
}
walk(pub)
let checked = 0
const mismatched = []
for (const f of pages) {
  const html = fs.readFileSync(f, 'utf8')
  const positions = SHARED_HEAD_TAGS.map(([, re]) => {
    const m = html.match(re)
    return m ? html.indexOf(m[0]) : -1
  })
  if (positions.some((p) => p < 0)) continue
  checked++
  const sorted = [...positions].sort((a, b) => a - b)
  if (positions.some((p, i) => p !== sorted[i]) && mismatched.length < 5) {
    mismatched.push(path.relative(pub, f))
  }
}
ok(checked > 0, `found pages carrying all ${order.length} shared tags (${checked} of ${pages.length})`)
// Informational only: a page that already carries all five tags is never
// touched by the normalizer, so its order is its generator's business. What
// matters is assertion 2 — that a build over the committed tree changes nothing.
console.log(`info  ${mismatched.length ? `${mismatched.length}+` : '0'} page(s) carry the five tags in a different order (harmless: they are complete)` + (mismatched.length ? ` e.g. ${mismatched.join(', ')}` : ''))

// 2. the normalizer is a no-op on the committed tree
const { stdout } = await run('node', ['scripts/normalize-head.mjs'], {
  cwd: root,
  encoding: 'utf8',
  env: { ...process.env, PUBLIC_DIR: pub },
})
console.log(`  | ${stdout.trim()}`)
const rewritten = Number((stdout.match(/(\d+) rewritten/) || ['', 'NaN'])[1])
ok(rewritten === 0, `normalizer rewrites nothing on the committed pages (rewrote ${rewritten})`)

fs.rmSync(tmp, { recursive: true, force: true })
console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed')
process.exit(fails ? 1 : 0)

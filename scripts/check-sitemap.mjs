// Verify public/sitemap.xml lastmod values against each page's real content
// change (the same rule generate-seo.mjs uses). Run after npm run content.
// Exits 1 with one line per problem.
import fs from 'fs'
import { execSync } from 'child_process'
import { readSitemapXml } from './sitemap-files.mjs'

const xml = readSitemapXml()
const entries = [...xml.matchAll(/<loc>(.*?)<\/loc>\s*<lastmod>(.*?)<\/lastmod>/g)]
if (!entries.length) { console.log('sitemap: no url entries'); process.exit(1) }

const gitDate = (f) => {
  try {
    const out = execSync(`git log -1 --format=%cs -- "${f}"`, { encoding: 'utf8' }).trim()
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : null
  } catch { return null }
}

// A shallow clone cannot answer "when did this file last change": every path
// resolves to the single fetched commit, so the comparison below would report
// the whole sitemap as wrong. That is a property of the checkout, not of the
// sitemap, so say so and check only what a shallow clone can still prove.
const shallow = (() => {
  try {
    return execSync('git rev-parse --is-shallow-repository', { encoding: 'utf8' }).trim() === 'true'
  } catch { return false }
})()

const problems = []
const seen = new Set()
// Every URL must carry a lastmod: an entry without one is dropped from
// `entries` above and would otherwise never be checked. A page with no real
// content date must be fixed at the source, not left silently dateless.
const locCount = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].length
if (locCount !== entries.length) {
  problems.push(`${locCount - entries.length} url entr(ies) carry no <lastmod>`)
}
for (const [, loc, lastmod] of entries) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lastmod)) { problems.push(`${loc}: lastmod not YYYY-MM-DD`); continue }
  seen.add(lastmod)
  const m = loc.match(/\/articles\/([^/]+)\/$/)
  if (!m) continue
  const slug = m[1]
  if (slug.startsWith('grade-')) continue
  const source = fs.existsSync(`scripts/articles/data/${slug}.json`)
    ? `scripts/articles/data/${slug}.json`
    : slug.startsWith('p1-') ? 'scripts/articles/build_p1.py' : null
  if (!source) continue
  let expected = null
  try {
    const dm = JSON.parse(fs.readFileSync(source, 'utf8')).dateModified
    if (dm && /^\d{4}-\d{2}-\d{2}$/.test(dm)) expected = dm
  } catch {}
  expected = expected || (shallow ? null : gitDate(source))
  if (expected && lastmod !== expected) problems.push(`${loc}: lastmod ${lastmod} != content change ${expected}`)
}
if (seen.size < 2) problems.push(`sitemap: all ${entries.length} lastmod values identical (${[...seen][0]}); a bulk rebuild date is not a content change`)
const note = shallow ? ' (shallow clone: commit dates not compared — run in a full clone to check them)' : ''
console.log(problems.join('\n') || `sitemap lastmod: ok (${entries.length} urls, ${seen.size} distinct dates)${note}`)
process.exit(problems.length ? 1 : 0)

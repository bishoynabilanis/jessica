/**
 * Puts the three "this site is an installable app" tags on every generated
 * page: the web app manifest link, an apple-touch-icon and a theme-color.
 *
 * The site's <head> is written by more than a dozen separate generators
 * (build_articles.py, build_p1.py, build_review.py, build_learn.py,
 * generate-watch.mjs, generate-watch-grammar.mjs, generate-subjects.mjs,
 * generate-install.mjs, generate-topics*.mjs, generate-features.mjs,
 * generate-faq.mjs, generate-html-sitemap.mjs ...) plus a handful of
 * hand-maintained pages, and only the app shell ever linked the manifest.
 * Editing every head was the alternative; this runs at the end of
 * `npm run content`, covers every page including the hand-maintained ones and
 * any generator added later, and never touches a tag that is already there.
 *
 * Idempotent: a page that already carries a tag is left byte-for-byte alone,
 * so a rebuild commits nothing.
 */
import fs from 'node:fs'
import path from 'node:path'
import { SHARED_HEAD_TAGS } from './head-links.mjs'

// Overridable so tests/shared-head-order.test.mjs can run the normalizer
// against a throwaway copy instead of the working tree.
const ROOT = process.env.PUBLIC_DIR || 'public'

// Pages live at three different depths, and every other head tag in this repo
// is written relative to the page, so these are too: a root-absolute path would
// be the first of its kind and would not resolve for audit-seo.mjs.
const tagsFor = (file, html) => {
  const dir = path.relative(ROOT, path.dirname(file)).replace(/\\/g, '/')
  const up = dir ? '../'.repeat(dir.split('/').length) : ''
  return SHARED_HEAD_TAGS
    .filter(([, , , skip]) => !(skip && skip(file)))
    .map(([name, re, tag]) => [name, re, tag(up, html)])
}

function htmlFiles(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...htmlFiles(full))
    else if (entry.name.endsWith('.html')) out.push(full)
  }
  return out
}

// Derived from the one list, so a new shared tag cannot leave the counter undefined.
const counts = Object.fromEntries(SHARED_HEAD_TAGS.map(([name]) => [name, { added: 0, present: 0 }]))
let pages = 0
let skipped = 0
let changedFiles = 0

for (const file of htmlFiles(ROOT)) {
  const html = fs.readFileSync(file, 'utf8')
  if (!/<head[^>]*>/i.test(html)) { skipped += 1; continue }
  pages += 1
  const tags = tagsFor(file, html)
  const missing = []
  for (const [name, re, tag] of tags) {
    if (re.test(html)) counts[name].present += 1
    else missing.push([name, tag])
  }
  if (!missing.length) continue
  const block = missing.map(([, tag]) => tag).join('\n')
  const afterTitle = html.replace(/<\/title>/i, (m) => `${m}\n${block}`)
  const next = afterTitle !== html ? afterTitle : html.replace(/<head[^>]*>/i, (m) => `${m}\n${block}`)
  if (next === html) { skipped += 1; continue }
  fs.writeFileSync(file, next)
  changedFiles += 1
  for (const [name] of missing) counts[name].added += 1
}

const summary = Object.keys(counts).map((name) => `${name} +${counts[name].added} (${counts[name].present} already)`).join(', ')
console.log(`head links: ${pages} page(s) checked, ${changedFiles} rewritten — ${summary}${skipped ? `, ${skipped} skipped (no <head>)` : ''}`)

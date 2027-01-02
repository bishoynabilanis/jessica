/**
 * A grade hub points at its grade's index page on the Jessica blog.
 *
 * The blog builds one index page per grade from its own posts. The site's grade
 * hubs are the strongest internal pages we have, so each one links its grade's
 * blog page (main, 2026-12-30). A lesson page is not a hub and carries no such
 * link, and a grade with no blog page names none.
 */
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'

const BASE = 'https://jessica-edu-eg.blogspot.com/p/'
const HUBS = {
  'public/articles/grade-4/index.html': 'blog-page_755.html',
  'public/articles/grade-5/index.html': 'blog-page_341.html',
  'public/articles/grade-7/index.html': 'blog-page_30.html',
  'public/articles/grade-8/index.html': 'blog-page_142.html',
  'public/articles/grade-9/index.html': 'blog-page.html',
  'public/articles/primary-1/index.html': 'blog-page_793.html',
}
const problems = []
for (const [file, slug] of Object.entries(HUBS)) {
  assert.ok(existsSync(file), `${file} is missing`)
  const html = readFileSync(file, 'utf8')
  const hits = [...html.matchAll(/<p class="blog-grade"><a href="([^"]+)"/g)].map((m) => m[1])
  if (hits.length !== 1) problems.push(`${file}: ${hits.length} blog-grade link(s), expected 1`)
  else if (hits[0] !== BASE + slug) problems.push(`${file}: links ${hits[0]}, expected ${BASE + slug}`)
}
// a grade hub with no blog page must not carry the line
for (const file of []) {
  if (existsSync(file) && readFileSync(file, 'utf8').includes('class="blog-grade"')) {
    problems.push(`${file}: names a blog page for a grade that has none`)
  }
}
// the /learn/ hub of a grade with a blog page links it too; a held grade names none
const LEARN = {
  'public/learn/prep3-english-t1/index.html': 'blog-page.html',
  'public/learn/prim5-english-t1/index.html': 'blog-page_341.html',
}
for (const [file, slug] of Object.entries(LEARN)) {
  if (!existsSync(file)) { problems.push(`${file} is missing`); continue }
  const hits = [...readFileSync(file, 'utf8').matchAll(/<p class="blog-grade"><a href="([^"]+)"/g)].map((m) => m[1])
  if (hits.length !== 1) problems.push(`${file}: ${hits.length} blog-grade link(s), expected 1`)
  else if (hits[0] !== BASE + slug) problems.push(`${file}: links ${hits[0]}, expected ${BASE + slug}`)
}
// the "pick your grade" pages the app links to carry the same line, from the
// grade-page generator; a grade with no blog page names none
const GRADE_PAGES = {
  'public/welcome/grades/prep-1/index.html': 'blog-page_30.html',
  'public/welcome/grades/prep-2/index.html': 'blog-page_142.html',
  'public/welcome/grades/prep-3/index.html': 'blog-page.html',
  'public/welcome/grades/primary-1/index.html': 'blog-page_793.html',
  'public/welcome/grades/primary-4/index.html': 'blog-page_755.html',
  'public/welcome/grades/primary-5/index.html': 'blog-page_341.html',
}
for (const [file, slug] of Object.entries(GRADE_PAGES)) {
  if (!existsSync(file)) { problems.push(`${file} is missing`); continue }
  // read the strip out of .grade-nav: the line belongs there, so a copy pasted
  // somewhere else on the page must not satisfy the check
  const nav = (readFileSync(file, 'utf8').match(/<div class="grade-nav">([\s\S]*?)<\/div>/) || [, ''])[1]
  const hits = [...nav.matchAll(/<a href="(https:\/\/jessica-edu-eg\.blogspot\.com\/p\/[^"]+)">📚 كل دروس الصف/g)].map((m) => m[1])
  if (hits.length !== 1) problems.push(`${file}: ${hits.length} grade-page blog link(s) in grade-nav, expected 1`)
  else if (hits[0] !== BASE + slug) problems.push(`${file}: grade-nav links ${hits[0]}, expected ${BASE + slug}`)
}
for (const g of ['primary-2', 'primary-3', 'primary-6']) {
  const file = `public/welcome/grades/${g}/index.html`
  if (existsSync(file) && readFileSync(file, 'utf8').includes('كل دروس الصف')) {
    problems.push(`${file}: names a blog page for a grade that has none`)
  }
}
// the English grade pages carry the same line in English (IDEA 290), same rule:
// a grade with no blog page names none
const EN_GRADE_PAGES = {
  'public/welcome/en/grades/prep-1/index.html': 'blog-page_30.html',
  'public/welcome/en/grades/prep-2/index.html': 'blog-page_142.html',
  'public/welcome/en/grades/prep-3/index.html': 'blog-page.html',
  'public/welcome/en/grades/primary-1/index.html': 'blog-page_793.html',
  'public/welcome/en/grades/primary-4/index.html': 'blog-page_755.html',
  'public/welcome/en/grades/primary-5/index.html': 'blog-page_341.html',
}
const EN_TEXT = '📚 Every lesson of this grade, written on the blog'
for (const [file, slug] of Object.entries(EN_GRADE_PAGES)) {
  if (!existsSync(file)) { problems.push(`${file} is missing`); continue }
  const html = readFileSync(file, 'utf8')
  const hits = [...html.matchAll(/<a href="(https:\/\/jessica-edu-eg\.blogspot\.com\/p\/[^"]+)">📚 Every lesson of this grade, written on the blog/g)].map((m) => m[1])
  if (hits.length !== 1) problems.push(`${file}: ${hits.length} English grade-page blog link(s), expected 1`)
  else if (hits[0] !== BASE + slug) problems.push(`${file}: links ${hits[0]}, expected ${BASE + slug}`)
  if (!html.includes(EN_TEXT)) problems.push(`${file}: the English blog line is missing`)
}
for (const g of ['primary-2', 'primary-3', 'primary-6']) {
  const file = `public/welcome/en/grades/${g}/index.html`
  if (existsSync(file) && readFileSync(file, 'utf8').includes(EN_TEXT)) {
    problems.push(`${file}: names a blog page for a grade that has none`)
  }
}
for (const file of []) {
  if (existsSync(file) && readFileSync(file, 'utf8').includes('class="blog-grade"')) {
    problems.push(`${file}: names a blog page for a grade that has none`)
  }
}
// lesson pages never carry it
import { readdirSync } from 'node:fs'
for (const entry of readdirSync('public/articles', { withFileTypes: true })) {
  if (!entry.isDirectory() || entry.name.startsWith('grade-') || entry.name === 'primary-1') continue
  const f = `public/articles/${entry.name}/index.html`
  if (existsSync(f) && readFileSync(f, 'utf8').includes('class="blog-grade"')) {
    problems.push(`${f}: a lesson page links a grade blog page`)
  }
}
if (problems.length) {
  console.error(`blog grade links: ${problems.length} problem(s)`)
  for (const p of problems.slice(0, 10)) console.error('  ' + p)
  process.exit(1)
}
console.log(`blog grade links: ${Object.keys(HUBS).length} hub(s) + ${Object.keys(GRADE_PAGES).length} Arabic grade page(s) + ${Object.keys(EN_GRADE_PAGES).length} English grade page(s) link their blog grade page; 0 on lesson pages`)

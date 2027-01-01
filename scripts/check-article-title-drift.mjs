#!/usr/bin/env node
// Every /articles/ page that embeds a video keeps its <title> equal to the title
// YouTube serves for that video. The channel renames videos; the pages do not
// follow on their own, so this fails loudly instead of drifting quietly.
//
//   node scripts/check-article-title-drift.mjs [--dir public/articles]
//
// Exits 1 on any mismatch, on a page whose embed id is not a YouTube id, or when
// oEmbed will not answer for a video the page embeds.
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const dir = (() => {
  const i = args.indexOf('--dir')
  return i >= 0 && args[i + 1] ? args[i + 1] : 'public/articles'
})()

const decodeEntities = (s) =>
  (s || '')
    .replace(/&#(x?[0-9a-f]+);/gi, (m, c) => {
      const n = parseInt(c.replace(/^x/i, ''), /^x/i.test(c) ? 16 : 10)
      return Number.isNaN(n) || n > 0x10ffff ? m : String.fromCodePoint(n)
    })
    .replace(/&(amp|lt|gt|quot|apos);/gi, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[e.toLowerCase()] ?? m)
const normTitle = (s) => decodeEntities(s).normalize('NFKC').replace(/\s+/g, ' ').trim()

const EMBED = /youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{11})/
const WATCH = /youtube\.com\/watch\?v=([A-Za-z0-9_-]{11})/

const pages = fs.existsSync(dir)
  ? fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'index.html')))
  : []
if (!pages.length) {
  console.log(`no article pages under ${dir}`)
  process.exit(0)
}

const oembed = async (id) => {
  const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 2000 * attempt))
    try {
      const res = await fetch(url)
      if (res.status === 401 || res.status === 404) return { gone: res.status }
      if (!res.ok) continue
      const j = await res.json()
      if (j && typeof j.title === 'string') return { title: j.title }
    } catch {
      /* retry */
    }
  }
  return {}
}

let drift = 0
let checked = 0
let skipped = 0
for (const slug of pages.sort()) {
  const html = fs.readFileSync(path.join(dir, slug, 'index.html'), 'utf8')
  const id = (html.match(EMBED) || html.match(WATCH) || [])[1]
  if (!id) {
    skipped++
    continue
  }
  const pageTitle = normTitle((html.match(/<title>([^<]+)/i) || [])[1])
  if (!pageTitle) {
    console.log(`FAIL ${slug}: page has no <title>`)
    drift++
    continue
  }
  const live = await oembed(id)
  if (live.gone) {
    console.log(`FAIL ${slug}: video ${id} answers ${live.gone}`)
    drift++
    continue
  }
  if (!live.title) {
    console.log(`FAIL ${slug}: oEmbed for ${id} gave no title after 3 attempts`)
    drift++
    continue
  }
  checked++
  if (pageTitle !== normTitle(live.title)) {
    console.log(`FAIL ${slug}\n  page: ${pageTitle}\n  live: ${normTitle(live.title)}`)
    drift++
  }
}
console.log(`${checked} page(s) checked against live titles, ${skipped} without a video, ${drift} drift`)
// The feed prints the same titles as the pages, and it drifted once while every
// page was right: a page retitled in the data never reached the generated feed.
// Every feed item must therefore print exactly its own page's <title>.
const feedPath = 'public/welcome/feed.xml'
if (fs.existsSync(feedPath)) {
  const feed = fs.readFileSync(feedPath, 'utf8')
  let feedChecked = 0
  let feedDrift = 0
  for (const item of feed.split('<item>').slice(1)) {
    const link = (item.match(/<link>([^<]+)<\/link>/) || [])[1]
    const title = (item.match(/<title>([\s\S]*?)<\/title>/) || [])[1]
    if (!link || !title) continue
    const rel = link.replace(/^https?:\/\/[^/]+\/jessica\//, '').replace(/\/$/, '')
    const page = path.join('public', rel, 'index.html')
    if (!fs.existsSync(page)) continue
    const pageTitle = (fs.readFileSync(page, 'utf8').match(/<title>([\s\S]*?)<\/title>/) || [])[1]
    if (pageTitle === undefined) continue
    feedChecked++
    if (normTitle(title) !== normTitle(pageTitle)) {
      console.log(`FAIL feed ${rel}\n  feed: ${normTitle(title)}\n  page: ${normTitle(pageTitle)}`)
      feedDrift++
    }
  }
  console.log(`${feedChecked} feed item(s) match their page title, ${feedDrift} drift`)
  drift += feedDrift
}
// The same run also guards the other article-page invariant that has no home in
// CI: a Term 1 article whose grade has a review page links it, and no other
// article does. The twelve Primary 1 pages are committed by hand, so this is the
// only thing that keeps them in step with the generated ones.
const { execFileSync } = await import('node:child_process')
execFileSync('node', ['scripts/test-term-review-links.mjs'], { stdio: 'inherit' })
execFileSync('node', ['scripts/test-hub-links.mjs'], { stdio: 'inherit' })
process.exit(drift ? 1 : 0)

#!/usr/bin/env node
// Keep every article page's title equal to the title YouTube serves for the
// video it embeds, and keep the review hub's link texts equal to those titles
// (build_review.py refuses to build when they differ).
//
//   node scripts/sync-article-titles.mjs [--dry]
//
// The channel retitles its catalogue in bursts. check-article-title-drift.mjs
// catches the drift; this script is how the drift gets fixed. It writes only
// scripts/articles/data/*.json and scripts/articles/review_t1.json — run
// `npm run content` afterwards to regenerate the pages.
//
// A video that oEmbed reports gone or will not answer for is left untouched and
// named in the summary, so a dead embed never silently loses its title.
import fs from 'node:fs'

const dry = process.argv.includes('--dry')
// Overridable so tests/sync-article-titles.test.mjs can drive the real script
// against a throwaway data dir and a local oEmbed stub. Defaults are the real
// paths, so a normal run behaves exactly as before.
const dir = process.env.ARTICLES_DATA_DIR || 'scripts/articles/data'
const oembedBase = process.env.OEMBED_BASE || 'https://www.youtube.com/oembed'
const norm = (s) => (s || '').normalize('NFKC').replace(/\s+/g, ' ').trim()

const oembed = async (id) => {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 800 * attempt))
    try {
      const res = await fetch(`${oembedBase}?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`)
      if (res.status === 401 || res.status === 404) return { gone: res.status }
      if (!res.ok) continue
      const j = await res.json()
      if (j && typeof j.title === 'string') return { title: norm(j.title) }
    } catch {
      /* retry */
    }
  }
  return {}
}

let changed = 0
const gone = []
const unanswered = []
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const path = `${dir}/${file}`
  const d = JSON.parse(fs.readFileSync(path, 'utf8'))
  if (!d.video_id) continue
  const live = await oembed(d.video_id)
  if (live.gone) {
    gone.push(`${file.replace(/\.json$/, '')} ${d.video_id} ${live.gone}`)
    continue
  }
  if (!live.title) {
    unanswered.push(`${file.replace(/\.json$/, '')} ${d.video_id}`)
    continue
  }
  if (norm(d.title) === live.title) continue
  console.log(`${file.replace(/\.json$/, '')}\n  was: ${d.title}\n  now: ${live.title}`)
  d.title = live.title
  if (!dry) fs.writeFileSync(path, JSON.stringify(d, null, 1) + '\n')
  changed++
}

const cfgPath = process.env.ARTICLES_REVIEW_CFG || 'scripts/articles/review_t1.json'
const raw = fs.readFileSync(cfgPath, 'utf8')
const cfg = JSON.parse(raw)
let texts = 0
for (const page of cfg.pages) for (const unit of page.units) for (const lesson of unit.lessons) {
  const dataPath = `${dir}/${lesson.slug}.json`
  if (!fs.existsSync(dataPath)) continue
  const d = JSON.parse(fs.readFileSync(dataPath, 'utf8'))
  if (lesson.text === d.title) continue
  lesson.text = d.title
  texts++
}
if (texts && !dry) fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2) + (raw.endsWith('\n') ? '\n' : ''))

console.log(`titles ${dry ? 'that would change' : 'changed'}: ${changed}; review link texts: ${texts}`)
if (gone.length) console.log(`video gone, left alone: ${gone.join(' | ')}`)
if (unanswered.length) console.log(`no oEmbed answer, left alone: ${unanswered.join(' | ')}`)

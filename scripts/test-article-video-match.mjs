// Guards one class of drift: an article page embedding a different video from
// the watch page for the same lesson. It shipped once — the watch page moved to
// a re-published video and the article's own data file kept the old id, so the
// article's JSON-LD, its iframe, its thumbnail and its YouTube link all pointed
// at the superseded video while its uploadDate had already moved.
//
// The rule reads both sides from what is actually published: the watch data's
// youtubeId against the id the article page really carries.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { VIDEOS } from './watch-videos-data.mjs'

const idFrom = (html, re) => {
  const m = html.match(re)
  return m ? m[1] : null
}

// An article's slug is not a reliable key: the Prep 2 Unit 5 Lesson 1 article
// lives at p2-t1-u5-l1 while the watch page is pr2-t1-u5-l1. The article's own
// data file carries grade, unit and lesson, and that is the same triple
// build_articles.py uses to read the watch data, so match on it here too.
// The article data spells the grade in Arabic; the watch data carries the number.
const GRADE_NUM = {
  'أولى ابتدائي': 1, 'تانية ابتدائي': 2, 'تالتة ابتدائي': 3, 'رابعة ابتدائي': 4,
  'خامسة ابتدائي': 5, 'سادسة ابتدائي': 6, 'أولى إعدادي': 7, 'تانية إعدادي': 8, 'تالتة إعدادي': 9,
}
const ARTICLE_DATA = 'scripts/articles/data'
const articles = readdirSync(ARTICLE_DATA)
  .filter((f) => f.endsWith('.json'))
  .map((f) => {
    const dir = f.replace(/\.json$/, '')
    return existsSync(`public/articles/${dir}/index.html`)
      ? { dir, data: JSON.parse(readFileSync(`${ARTICLE_DATA}/${f}`, 'utf8')) }
      : null
  })
  .filter(Boolean)

let checked = 0
let skipped = 0
for (const { dir, data } of articles) {
  const grade = GRADE_NUM[String(data.grade).trim()]
  const v = VIDEOS.find((x) => x.grade === grade && x.unit === data.unit && x.lesson === data.lesson)
  if (!v || !v.youtubeId) { skipped++; continue }
  const html = readFileSync(`public/articles/${dir}/index.html`, 'utf8')

  const contentUrl = idFrom(html, /"contentUrl":\s*"https:\/\/[^"]*\/watch\?v=([A-Za-z0-9_-]+)"/)
  const embedUrl = idFrom(html, /"embedUrl":\s*"https:\/\/[^"]*\/embed\/([A-Za-z0-9_-]+)"/)
  const iframe = idFrom(html, /<iframe[^>]*src="https:\/\/[^"]*\/embed\/([A-Za-z0-9_-]+)"/)
  const link = idFrom(html, /href="https:\/\/www\.youtube\.com\/watch\?v=([A-Za-z0-9_-]+)"/)
  const og = idFrom(html, /og:image"\s*content="https:\/\/i\.ytimg\.com\/vi\/([A-Za-z0-9_-]+)\//)

  assert.ok(contentUrl, `${dir}: no contentUrl in the article's JSON-LD`)
  for (const [field, got] of [['contentUrl', contentUrl], ['embedUrl', embedUrl], ['iframe', iframe], ['watch link', link], ['og:image', og]]) {
    assert.equal(got, v.youtubeId, `${dir}: article ${field} points at ${got}, the watch page at ${v.youtubeId}`)
  }
  checked++
}

console.log(`test-article-video-match: ok (${checked} article page(s) match their watch page, ${skipped} lesson(s) without an article)`)

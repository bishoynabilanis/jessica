/**
 * The feed is newest first.
 *
 * A reader with no pubDate orders an RSS feed by position, so the static pages
 * used to fill the top of the feed and the newest lesson sat at item 135 of
 * 194. Dated items must lead, newest first, and no dated item may follow an
 * undated one.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const FILE = 'public/welcome/feed.xml'
const xml = readFileSync(FILE, 'utf8')
const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1])
assert.ok(items.length > 0, 'the feed has no items')

const dates = items.map((item) => {
  const match = item.match(/<pubDate>([^<]*)<\/pubDate>/)
  if (!match) return null
  const t = Date.parse(match[1])
  return Number.isNaN(t) ? null : t
})

assert.ok(dates[0] !== null, 'the first feed item has no pubDate, so readers order it by position')

const firstUndated = dates.indexOf(null)
const dated = firstUndated === -1 ? dates : dates.slice(0, firstUndated)
assert.ok(
  !dates.slice(firstUndated === -1 ? dates.length : firstUndated).some((d) => d !== null),
  'a dated item appears after an undated one',
)
for (let i = 1; i < dated.length; i += 1) {
  assert.ok(dated[i - 1] >= dated[i], `feed order breaks at item ${i + 1}: ${new Date(dated[i - 1]).toISOString()} before ${new Date(dated[i]).toISOString()}`)
}


// The four term-review pages are the exam-season pages; the feed missed them entirely
// because they are built from review_t1.json rather than a per-lesson data file
// (idea 327). Each must be in the feed, dated the day its own page prints.
import { existsSync } from 'node:fs'
for (const slug of ['review-t1-prep-1', 'review-t1-prep-2', 'review-t1-prep-3', 'review-t1-primary-1']) {
  const page = `public/articles/${slug}/index.html`
  assert.ok(existsSync(page), `${slug}: the review page is missing`)
  const html = readFileSync(page, 'utf8')
  const day = html.match(/<p class="pubdate">[^<]*<time datetime="(\d{4}-\d{2}-\d{2})"/)?.[1]
  assert.ok(day, `${slug}: the page prints no last-update date`)
  const url = `https://bishoynabilanis.github.io/jessica/articles/${slug}/`
  const item = items.find((body) => body.includes(`<guid isPermaLink="true">${url}</guid>`))
  assert.ok(item, `${slug}: the feed has no item for ${url}`)
  const stamp = item.match(/<pubDate>([^<]*)<\/pubDate>/)?.[1]
  assert.ok(stamp, `${slug}: the feed item carries no pubDate`)
  // The feed writes UTC; the page prints a Dubai date, so compare instants, not strings.
  assert.equal(Date.parse(stamp), Date.parse(`${day}T00:00:00+04:00`), `${slug}: the feed says ${stamp}, the page prints ${day}`)
}

console.log(`feed order: ${dated.length} dated item(s) newest first, ${items.length - dated.length} undated last`)

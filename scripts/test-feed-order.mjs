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

console.log(`feed order: ${dated.length} dated item(s) newest first, ${items.length - dated.length} undated last`)

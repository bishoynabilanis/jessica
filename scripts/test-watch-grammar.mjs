/**
 * Guards /watch/grammar/ and the one link that reaches it.
 *
 * The page is the home of the Prep 1 English videos that are not book lessons,
 * so the counts here are the promise: 12 grammar + 12 extra, every one of them
 * reachable from the watch index, and each one played on its own page under
 * ./<slug>/ rather than here. The hub lists its videos; it does not play them
 * (idea 295: 24 players on one URL is what Search Console reports as "Video
 * isn't on a watch page"). HUB_PLAYERS_BAD=1 puts a player back and must FAIL.
 */
import assert from 'node:assert'
import fs from 'node:fs'

import { PREP1_LEAVING } from './watch-grammar-data.mjs'
import { readSitemapXml } from './sitemap-files.mjs'

const page = fs.readFileSync('public/watch/grammar/index.html', 'utf8')
const index = fs.readFileSync('public/watch/index.html', 'utf8')
const sitemap = readSitemapXml()

// The sitemap is one long string, so a bare includes() proves only that a value
// exists somewhere in it: a duration sitting in another page's entry would pass.
// These helpers cut out the single <url> block for a grammar page and check
// inside that block only.
function grammarEntry(slug) {
  const loc = `<loc>https://bishoynabilanis.github.io/jessica/watch/grammar/${slug}/</loc>`
  const at = sitemap.indexOf(loc)
  assert.ok(at >= 0, `sitemap must carry ${slug}`)
  const start = sitemap.lastIndexOf('<url>', at)
  const end = sitemap.indexOf('</url>', at)
  assert.ok(start >= 0 && end > at, `sitemap entry for ${slug} is not a complete <url> block`)
  return sitemap.slice(start, end)
}

const expected = PREP1_LEAVING.map((v) => v.youtubeId)
const bad = process.env.HUB_PLAYERS_BAD === '1'
// A player on the hub is the defect this guards: one URL, one video, and that
// video's own page is ./<slug>/. The bad run re-adds one to prove the check bites.
const hub = bad
  ? page.replace('</ul>', `<iframe src="https://www.youtube-nocookie.com/embed/${expected[0]}" title="x"></iframe></ul>`)
  : page

const players = [...hub.matchAll(/<iframe[^>]+youtube-nocookie\.com\/embed\/([A-Za-z0-9_-]{11})/g)].map((m) => m[1])
assert.deepStrictEqual(players, [], `the hub must not play a video itself (found ${players.join(', ')})`)

// Every video is still reachable from the hub: one card link per row, and its
// thumbnail points at the same video the page it links to plays.
const cards = [...hub.matchAll(/<a class="thumb" href="\.\/([a-z0-9-]+)\/"><img src="https:\/\/i\.ytimg\.com\/vi\/([A-Za-z0-9_-]{11})\/hqdefault\.jpg"/g)]
assert.strictEqual(cards.length, expected.length, `the hub must link one card per video (${cards.length} vs ${expected.length})`)
assert.deepStrictEqual(cards.map((m) => m[2]).sort(), [...expected].sort(), 'the hub must link exactly the videos in the data')
assert.strictEqual(new Set(cards.map((m) => m[1])).size, cards.length, 'the hub must not repeat a card')

const grammar = PREP1_LEAVING.filter((v) => v.kind === 'grammar').length
const extra = PREP1_LEAVING.filter((v) => v.kind === 'extra').length
assert.strictEqual(grammar, 12, `expected 12 grammar videos, data has ${grammar}`)
assert.strictEqual(extra, 12, `expected 12 extra videos, data has ${extra}`)

// Each group renders under its own heading, so a video cannot silently move
// from one group to the other.
const grammarPart = page.split('<h2>شرح إضافي</h2>')[0]
const extraPart = page.split('<h2>شرح إضافي</h2>')[1]
assert.strictEqual((grammarPart.match(/class="thumb" href="\.\//g) || []).length, 12, 'grammar group must hold 12 cards')
assert.strictEqual((extraPart.match(/class="thumb" href="\.\//g) || []).length, 12, 'extra group must hold 12 cards')

// An extra names the lesson it explains, or deliberately names none when it
// explains no single lesson (the tenses revision). The unit/lesson line belongs
// to the grammar cards only: on an extra it would describe the row it used to
// fill, not the lesson it teaches.
const named = (extraPart.match(/شرح إضافي لدرس:/g) || []).length
assert.strictEqual(named, 11, `11 extras must name their lesson, page has ${named}`)
assert.strictEqual((extraPart.match(/<h3>/g) || []).length - named, 1, 'exactly one extra must name no lesson')
assert.strictEqual((extraPart.match(/class="where"/g) || []).length, 0, 'an extra card must not print the old row line')
assert.strictEqual((grammarPart.match(/class="where"/g) || []).length, 12, 'every grammar card keeps its unit and lesson line')

// The page is reachable from the watch index, exactly once, and the link resolves
// relative to /watch/.
const links = [...index.matchAll(/<a class="grammar-link" href="([^"]+)"/g)].map((m) => m[1])
assert.deepStrictEqual(links, ['./grammar/'], 'watch index must link to the grammar page exactly once')

assert.match(page, /<link rel="canonical" href="https:\/\/bishoynabilanis\.github\.io\/jessica\/watch\/grammar\/" \/>/, 'canonical must be the grammar page')
assert.match(sitemap, /<loc>https:\/\/bishoynabilanis\.github\.io\/jessica\/watch\/grammar\/<\/loc>/, 'grammar page must be in the sitemap')

// The grammar series has one public playlist; the page links it once, from the
// grammar section, so a reader can carry the whole series to YouTube.
const playlist = [...page.matchAll(/href="(https:\/\/www\.youtube\.com\/playlist\?list=[A-Za-z0-9_-]+)"/g)].map((m) => m[1])
assert.deepStrictEqual(playlist, ['https://www.youtube.com/playlist?list=PLeZmKq4ef2mU'], 'the grammar page must link its playlist exactly once')
assert.ok(grammarPart.includes('youtube.com/playlist?list='), 'the playlist link belongs in the grammar section')

console.log(`test-watch-grammar: ok (${grammar} grammar + ${extra} extra, one player each, a page each, linked from /watch/, in sitemap)`)

// Every video has its own page under /watch/grammar/<slug>/, the hub links each
// card to it, and each page plays that video and links back to the hub.
const pages = new Map()
for (const item of PREP1_LEAVING) {
  const file = `public/watch/grammar/${item.slug}/index.html`
  assert.ok(fs.existsSync(file), `missing page for ${item.slug}`)
  const html = fs.readFileSync(file, 'utf8')
  // The player only: the page's VideoObject also names the embed URL, and a
  // second match there is markup, not a second player.
  const iframes = [...html.matchAll(/<iframe[^>]+src="https:\/\/www\.youtube-nocookie\.com\/embed\/([A-Za-z0-9_-]{11})"/g)].map((m) => m[1])
  assert.deepStrictEqual(iframes, [item.youtubeId], `${item.slug} must play its own video`)
  assert.ok(html.includes(`href="../"`), `${item.slug} must link back to the hub`)
  assert.ok(html.includes(`/watch/grammar/${item.slug}/`), `${item.slug} must carry its canonical`)
  if (item.kind === 'grammar') {
    assert.ok(html.includes('https://www.youtube.com/playlist?list=PLeZmKq4ef2mU'), `${item.slug} must link the playlist`)
  }
  pages.set(item.slug, html)
}
assert.strictEqual(pages.size, PREP1_LEAVING.length, 'one page per video')

// A share link is only useful if it carries the page it is on: decode the text
// parameter and check it names this video and this URL. The blog link is a plain
// link home, so it must not promise a written version of a rule that may not
// exist - the label says "مدونة جيسيكا" and nothing more.
const decodeShare = (href) => decodeURIComponent(href.replace('https://wa.me/?text=', ''))
for (const item of PREP1_LEAVING) {
  const html = pages.get(item.slug)
  const shares = [...html.matchAll(/<a href="(https:\/\/wa\.me\/\?text=[^"]+)" target="_blank" rel="noopener">/g)].map((m) => m[1])
  assert.strictEqual(shares.length, 1, `${item.slug} must carry exactly one share link`)
  const text = decodeShare(shares[0])
  assert.ok(text.includes(item.titleAr), `${item.slug} share text must name the video`)
  assert.ok(
    text.includes(`https://bishoynabilanis.github.io/jessica/watch/grammar/${item.slug}/`),
    `${item.slug} share text must carry this page's own URL`,
  )
  assert.strictEqual(
    (html.match(/href="https:\/\/jessica-edu-eg\.blogspot\.com\/"/g) || []).length,
    1,
    `${item.slug} must carry exactly one blog link`,
  )
}
// The hub shares the hub, not one video.
const hubShares = [...page.matchAll(/<a href="(https:\/\/wa\.me\/\?text=[^"]+)" target="_blank" rel="noopener">/g)].map((m) => m[1])
assert.strictEqual(hubShares.length, 1, 'the hub must carry exactly one share link')
assert.ok(
  decodeShare(hubShares[0]).endsWith('https://bishoynabilanis.github.io/jessica/watch/grammar/'),
  'the hub share link must point at the hub itself',
)


for (const item of PREP1_LEAVING) {
  assert.ok(page.includes(`href="./${item.slug}/"`), `hub must link the card for ${item.slug}`)
}

// Every page carries the same VideoObject block the /watch/<id>/ lesson pages
// carry: one video, its own thumbnail, its own upload date with a timezone, and
// the grade it teaches. Google reads this block and the video sitemap entry for
// the same URL together, so name and description are the video's own - the same
// strings the sitemap declares - not the page's <title>.
for (const item of PREP1_LEAVING) {
  const html = pages.get(item.slug)
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1])
  // Two blocks, like a lesson page: the video, and the trail that tells Google
  // where the page sits.
  assert.strictEqual(blocks.length, 2, `${item.slug} must carry the VideoObject and the BreadcrumbList`)
  const ld = JSON.parse(blocks[0])
  assert.strictEqual(ld['@context'], 'https://schema.org', `${item.slug} JSON-LD needs its context`)
  assert.strictEqual(ld['@type'], 'VideoObject', `${item.slug} JSON-LD must be a VideoObject`)
  assert.strictEqual(ld.name, item.titleAr, `${item.slug} VideoObject name must be the video's title`)
  assert.strictEqual(ld.description, item.summaryAr, `${item.slug} VideoObject description must be the video's summary`)
  assert.deepStrictEqual(
    ld.thumbnailUrl,
    [`https://i.ytimg.com/vi/${item.youtubeId}/maxresdefault.jpg`],
    `${item.slug} thumbnail must be its own video`,
  )
  assert.strictEqual(ld.uploadDate, item.uploadDate, `${item.slug} uploadDate must be the video's own`)
  assert.match(
    ld.uploadDate,
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/,
    `${item.slug} uploadDate needs a timezone`,
  )
  assert.strictEqual(
    ld.embedUrl,
    `https://www.youtube-nocookie.com/embed/${item.youtubeId}`,
    `${item.slug} embedUrl must be its own video`,
  )
  assert.strictEqual(
    ld.contentUrl,
    `https://www.youtube.com/watch?v=${item.youtubeId}`,
    `${item.slug} contentUrl must be its own video`,
  )
  assert.strictEqual(ld.inLanguage, 'ar', `${item.slug} must declare its language`)
  assert.strictEqual(ld.isFamilyFriendly, true, `${item.slug} must declare family friendliness`)
  assert.strictEqual(ld.educationalLevel, 'الأول الإعدادي', `${item.slug} must name the grade it teaches`)
  assert.strictEqual(ld.learningResourceType, 'Video lesson', `${item.slug} must declare its resource type`)
  assert.strictEqual(ld.publisher?.name, 'Jessica جيسيكا', `${item.slug} publisher must be Jessica`)
  // Duration comes from the video's own player metadata (durationSec). A row
  // without one must omit the key rather than state a length nobody verified.
  if (Number.isInteger(item.durationSec)) {
    const h = Math.floor(item.durationSec / 3600)
    const m = Math.floor((item.durationSec % 3600) / 60)
    const sec = item.durationSec % 60
    assert.strictEqual(
      ld.duration,
      `PT${h ? `${h}H` : ''}${m}M${sec}S`,
      `${item.slug} duration must be its measured length in ISO 8601`,
    )
  } else {
    assert.ok(!('duration' in ld), `${item.slug} must not declare an unmeasured duration`)
  }

  const crumb = JSON.parse(blocks[1])
  assert.strictEqual(crumb['@type'], 'BreadcrumbList', `${item.slug} second block must be the BreadcrumbList`)
  const items = crumb.itemListElement
  assert.deepStrictEqual(items.map((i) => i.position), [1, 2, 3], `${item.slug} breadcrumb positions must be 1..3`)
  assert.strictEqual(items[0].item, 'https://bishoynabilanis.github.io/jessica/watch/', `${item.slug} trail must start at the watch index`)
  assert.strictEqual(items[1].item, 'https://bishoynabilanis.github.io/jessica/watch/grammar/', `${item.slug} trail must pass through the hub`)
  assert.strictEqual(items[2].name, item.titleAr, `${item.slug} trail must end on the video's own title`)
  assert.ok(!('item' in items[2]), `${item.slug} trail must not give the current page a URL`)
}
// The hub is a CollectionPage with 24 players: a VideoObject there would claim a
// single video for it and contradict the page.
assert.ok(!page.includes('"@type": "VideoObject"'), 'the hub must not carry a VideoObject')

// The video sitemap carries every one of them, which it never did while they
// lived only as players inside the hub.
for (const item of PREP1_LEAVING) {
  // Everything below is asserted inside this page's own <url> block: its
  // thumbnail, its player and its duration, never a value that merely exists
  // somewhere else in the file.
  const entry = grammarEntry(item.slug)
  assert.ok(
    entry.includes(`<video:thumbnail_loc>https://i.ytimg.com/vi/${item.youtubeId}/maxresdefault.jpg</video:thumbnail_loc>`),
    `sitemap video entry must carry the thumbnail for ${item.youtubeId}`,
  )
  assert.ok(
    entry.includes(`<video:player_loc>https://www.youtube.com/embed/${item.youtubeId}</video:player_loc>`),
    `sitemap video entry must carry the player for ${item.youtubeId}`,
  )
  // A measured length belongs in the sitemap entry too, where Google reads it.
  if (Number.isInteger(item.durationSec)) {
    assert.ok(
      entry.includes(`<video:duration>${item.durationSec}</video:duration>`),
      `sitemap video entry must carry the duration for ${item.youtubeId}`,
    )
  } else {
    assert.ok(!entry.includes('<video:duration>'), `sitemap entry for ${item.slug} must not carry an unmeasured duration`)
  }
}

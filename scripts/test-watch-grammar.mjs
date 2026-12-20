/**
 * Guards /watch/grammar/ and the one link that reaches it.
 *
 * The page is the home of the Prep 1 English videos that are not book lessons,
 * so the counts here are the promise: 12 grammar + 12 extra, every one of them
 * with a player, and every one reachable from the watch index.
 */
import assert from 'node:assert'
import fs from 'node:fs'

import { PREP1_LEAVING } from './watch-grammar-data.mjs'

const page = fs.readFileSync('public/watch/grammar/index.html', 'utf8')
const index = fs.readFileSync('public/watch/index.html', 'utf8')
const sitemap = fs.readFileSync('public/sitemap.xml', 'utf8')

const ids = [...page.matchAll(/youtube-nocookie\.com\/embed\/([A-Za-z0-9_-]{11})/g)].map((m) => m[1])
const expected = PREP1_LEAVING.map((v) => v.youtubeId)

assert.strictEqual(ids.length, expected.length, `page must carry one player per video (${ids.length} vs ${expected.length})`)
assert.strictEqual(new Set(ids).size, ids.length, 'page must not repeat a video')
assert.deepStrictEqual([...ids].sort(), [...expected].sort(), 'page must carry exactly the videos in the data')

const grammar = PREP1_LEAVING.filter((v) => v.kind === 'grammar').length
const extra = PREP1_LEAVING.filter((v) => v.kind === 'extra').length
assert.strictEqual(grammar, 12, `expected 12 grammar videos, data has ${grammar}`)
assert.strictEqual(extra, 12, `expected 12 extra videos, data has ${extra}`)

// Each group renders under its own heading, so a video cannot silently move
// from one group to the other.
const grammarPart = page.split('<h2>شرح إضافي</h2>')[0]
const extraPart = page.split('<h2>شرح إضافي</h2>')[1]
assert.strictEqual((grammarPart.match(/youtube-nocookie\.com\/embed\//g) || []).length, 12, 'grammar group must hold 12 players')
assert.strictEqual((extraPart.match(/youtube-nocookie\.com\/embed\//g) || []).length, 12, 'extra group must hold 12 players')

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
assert.deepStrictEqual(playlist, ['https://www.youtube.com/playlist?list=PLbITt8Zf5M4M'], 'the grammar page must link its playlist exactly once')
assert.ok(grammarPart.includes('youtube.com/playlist?list='), 'the playlist link belongs in the grammar section')

console.log(`test-watch-grammar: ok (${grammar} grammar + ${extra} extra, one player each, linked from /watch/, in sitemap)`)

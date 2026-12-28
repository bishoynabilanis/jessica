// Control for the article title sync: proves an out-of-sync page actually gets
// fixed, and pins the shape of "follow" as an exact replace.
//
// Drives the real scripts/sync-article-titles.mjs against a throwaway copy of
// the article data and a local oEmbed stub, then renders with the real article
// builder, so the assertion is on the built page's <title>/og:title rather than
// on the JSON alone. Nothing here touches the repo's real data or public/.
import console from 'node:console'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { URL } from 'node:url'
import http from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)

const root = process.cwd()
const SLUG = 'p2-t1-u1-l1'
const LIVE = 'شرح إنجليزي تانية إعدادي ترم أول | Unit 1 Lesson 1 | Beyond My Looks'
const DIVERGED = 'شرح درس إنجليزي | التانية الإعدادي | الوحدة 1 · الدرس 1'

let fails = 0
const ok = (cond, msg) => {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}`)
  if (!cond) fails++
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'title-sync-'))
const data = path.join(tmp, 'data')
const out = path.join(tmp, 'public')
fs.cpSync(path.join(root, 'scripts/articles/data'), data, { recursive: true })
fs.copyFileSync(path.join(root, 'scripts/articles/review_t1.json'), path.join(tmp, 'review_t1.json'))

const target = path.join(data, `${SLUG}.json`)
const before = JSON.parse(fs.readFileSync(target, 'utf8'))
const videoId = before.video_id
ok(Boolean(videoId), `fixture ${SLUG} carries a video_id (${videoId})`)
before.title = DIVERGED
fs.writeFileSync(target, JSON.stringify(before, null, 1) + '\n')

// a second article stays in sync and must not be rewritten
const other = fs.readdirSync(data).filter((f) => f.endsWith('.json') && f !== `${SLUG}.json`).sort()[1]
const otherPath = path.join(data, other)
const otherBytes = fs.readFileSync(otherPath)

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://127.0.0.1')
  const id = new URL(u.searchParams.get('url') || 'http://x/watch?v=').searchParams.get('v')
  if (id === videoId) {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ title: LIVE }))
  } else {
    res.writeHead(404)
    res.end('not found')
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = `http://127.0.0.1:${server.address().port}/oembed`

let summary = ''
try {
  // async on purpose: the oEmbed stub lives in this process, so a synchronous
  // child would block the event loop that has to answer its requests.
  const r = await run('node', ['scripts/sync-article-titles.mjs'], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ARTICLES_DATA_DIR: data, ARTICLES_REVIEW_CFG: path.join(tmp, 'review_t1.json'), OEMBED_BASE: base },
  })
  summary = r.stdout
} finally {
  server.close()
}
console.log(summary.trim().split('\n').map((l) => `  | ${l}`).join('\n'))

const after = JSON.parse(fs.readFileSync(target, 'utf8'))
ok(after.title === LIVE, 'out-of-sync article data now equals the live YouTube title')
ok(!/^(\S+ )?[|·-]\s/.test(after.title) || after.title === LIVE, 'follow is an exact replace: no prefix or suffix added')
ok(!after.title.endsWith(' - Jessica'), 'brand suffix is not written into the data title')
ok(fs.readFileSync(otherPath).equals(otherBytes), `in-sync article ${other} is not rewritten`)
ok(/video gone, left alone:/.test(summary), 'a video oEmbed will not answer for is named and left alone')

const cfg = JSON.parse(fs.readFileSync(path.join(tmp, 'review_t1.json'), 'utf8'))
const lesson = cfg.pages.flatMap((p) => p.units).flatMap((u) => u.lessons).find((l) => l.slug === SLUG)
ok(!lesson || lesson.text === LIVE, 'review hub link text follows the same title')

await run('python3', ['scripts/articles/build_articles.py', '--data', data, '--out', out], { cwd: root })
const page = fs.readFileSync(path.join(out, SLUG, 'index.html'), 'utf8')
const titleTag = (page.match(/<title>([\s\S]*?)<\/title>/) || ['', ''])[1]
const ogTitle = (page.match(/<meta property="og:title" content="([\s\S]*?)"/) || ['', ''])[1]
ok(titleTag.startsWith(LIVE), `built page <title> follows the video: ${titleTag.slice(0, 60)}`)
ok(ogTitle === LIVE, 'built page og:title equals the video title exactly')
ok(!page.includes(DIVERGED), 'the stale title is gone from the built page')

fs.rmSync(tmp, { recursive: true, force: true })
console.log(fails ? `\n${fails} check(s) failed` : '\nall checks passed')
process.exit(fails ? 1 : 0)

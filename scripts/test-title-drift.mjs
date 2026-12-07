// Behavior test for checkTitleDrift/oembedTitle in seo-watch.mjs.
// Extracts the real functions from the file and runs them against a stubbed get().
// Exits 1 on any failure; prints a line per scenario.
import fs from 'node:fs'

const src = fs.readFileSync(new URL('./seo-watch.mjs', import.meta.url), 'utf8')
const mo = src.match(/async function oembedTitle[\s\S]*?\n}/)
const mc = src.match(/async function checkTitleDrift[\s\S]*?\n}/)
const mn = src.match(/const decodeEntities[\s\S]*?\nconst normTitle = [^\n]+/)
if (!mo || !mc || !mn) { console.error('drift functions not found in seo-watch.mjs'); process.exit(1) }

let stubGet
const get = (...a) => stubGet(...a)
const record = (n, ok, detail) => rows.push({ n, ok, detail })
let rows = []

function load(oSrc, nSrc, cSrc) {
  return new Function('get', 'record', 'SITE', 'sleep', `${nSrc}\n${oSrc}\n${cSrc}\nreturn checkTitleDrift`)(
    get, record, 'https://example.test', () => Promise.resolve())
}

// Real page fixture: the repo's own U2L1 article page.
const pagePath = new URL('../public/articles/p2-t1-u2-l1/index.html', import.meta.url)
const pageHtml = fs.readFileSync(pagePath, 'utf8')
const pageTitle = pageHtml.match(/<title>([^<]+)/i)[1]
const pageVideo = pageHtml.match(/youtube\.com\/watch\?v=([\w-]{11})/)[1]
const OEMBED = 'https://www.youtube.com/oembed'
const PAGE_URL = 'https://example.test/articles/p2-t1-u2-l1/'

function stubWith(oembed) {
  const calls = []
  stubGet = async (url) => {
    calls.push(url)
    if (url.startsWith(OEMBED)) {
      const r = typeof oembed === 'function' ? oembed(calls.filter((u) => u.startsWith(OEMBED)).length) : oembed
      if (r instanceof Error) throw r
      return { status: r.status, type: 'application/json', text: r.text || '' }
    }
    return { status: 200, type: 'text/html', text: stubWith.pageHtml }
  }
  stubWith.calls = calls
}

let bad = 0
function expect(name, cond, extra) {
  console.log(`${cond ? 'pass' : 'FAIL'} ${name}${extra ? ' · ' + extra : ''}`)
  if (!cond) bad++
}

async function main() {
  const checkTitleDrift = load(mo[0], mn[0], mc[0])

  // 1. Live title equals page title: no drift.
  rows = []
  stubWith.pageHtml = pageHtml
  stubWith({ status: 200, text: JSON.stringify({ title: pageTitle }) })
  let drift = await checkTitleDrift([PAGE_URL])
  expect('titles match', drift === 0 && rows[0]?.ok === true, rows[0]?.detail)

  // 2. video_id changed locally: the page now names a video with another title -> drift shows.
  rows = []
  stubWith.pageHtml = pageHtml.replace(pageVideo, 'ABCDEFGHIJK')
  stubWith({ status: 200, text: JSON.stringify({ title: 'Some Other Video Entirely' }) })
  drift = await checkTitleDrift([PAGE_URL])
  expect('video_id change shows title drift', drift === 1 && rows[0]?.ok === false && rows[0]?.n.includes('title drift'), rows[0]?.detail)

  // 3. Video gone: oEmbed 404 (and 401) warn.
  for (const code of [404, 401]) {
    rows = []
    stubWith.pageHtml = pageHtml
    stubWith({ status: code })
    drift = await checkTitleDrift([PAGE_URL])
    expect(`video answers ${code}`, drift === 1 && rows[0]?.ok === false && rows[0]?.detail.includes(String(code)), rows[0]?.detail)
  }

  // 3b. HTML entities in the page title (&#x27;) equal a plain apostrophe on YouTube.
  rows = []
  stubWith.pageHtml = pageHtml.replace(/<title>([^<]+)<\/title>/i, '<title>Gen Alpha&#x27;s Digital Life<\/title>')
  stubWith({ status: 200, text: JSON.stringify({ title: "Gen Alpha's Digital Life" }) })
  drift = await checkTitleDrift([PAGE_URL])
  expect('entity-escaped title matches', drift === 0 && rows[0]?.ok === true, rows[0]?.detail)

  // 4. Article page without a video is skipped quietly.
  rows = []
  stubWith.pageHtml = pageHtml.replace(/youtube\.com\/watch\?v=[\w-]{11}/g, '')
  stubWith({ status: 200, text: JSON.stringify({ title: pageTitle }) })
  drift = await checkTitleDrift([PAGE_URL])
  expect('no video on page: skipped', drift === 0 && rows.length === 0)

  // 5. oEmbed retries with backoff and recovers.
  rows = []
  stubWith.pageHtml = pageHtml
  stubWith((n) => (n < 3 ? new Error('boom') : { status: 200, text: JSON.stringify({ title: pageTitle }) }))
  drift = await checkTitleDrift([PAGE_URL])
  const oCalls = stubWith.calls.filter((u) => u.startsWith(OEMBED)).length
  expect('recovers after two oEmbed errors', drift === 0 && rows[0]?.ok === true && oCalls === 3, `oEmbed calls=${oCalls}`)

  // 6. Mutant: retries disabled must make scenario 5 fail.
  const mutated = mo[0].replace('attempts < 3', 'attempts < 1')
  if (mutated === mo[0]) {
    console.error('FAIL mutant anchor missed')
    bad++
  } else {
    const mutantDrift = load(mutated, mn[0], mc[0])
    rows = []
    stubWith.pageHtml = pageHtml
    stubWith((n) => (n < 3 ? new Error('boom') : { status: 200, text: JSON.stringify({ title: pageTitle }) }))
    drift = await mutantDrift([PAGE_URL])
    expect('mutant no-retry: drift reported', drift === 1 && rows[0]?.ok === false, rows[0]?.detail)
  }

  if (bad) { console.error(`${bad} scenario(s) failed`); process.exit(1) }
  console.log('title drift: all scenarios pass')
}
main()

// Isolated tests for scripts/seo-lib.mjs. fetch is stubbed: no network, no
// credentials, no live endpoints. Run: node tests/seo-lib-tests.mjs
import { Buffer } from 'node:buffer'
import console from 'node:console'
import process from 'node:process'
import zlib from 'node:zlib'
import { changedSince, lastRealScan, pingIndexNow, unzipEntry, validateMarker } from '../scripts/seo-lib.mjs'

let pass = 0
let fail = 0
const check = (name, cond) => {
  if (cond) { pass++; console.log(`PASS  ${name}`) } else { fail++; console.log(`FAIL  ${name}`) }
}

/* Build a real single-entry ZIP (deflate) the way actions/upload-artifact would. */
function makeZip(name, content) {
  const data = zlib.deflateRawSync(Buffer.from(content, 'utf8'))
  const nameBuf = Buffer.from(name, 'utf8')
  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0, 6)
  local.writeUInt16LE(8, 8); local.writeUInt16LE(0, 10); local.writeUInt16LE(0, 12)
  local.writeUInt32LE(0, 14); local.writeUInt32LE(data.length, 18)
  local.writeUInt32LE(content.length === 0 ? 0 : Buffer.byteLength(content), 22)
  local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28)
  const central = Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6)
  central.writeUInt16LE(0, 8); central.writeUInt16LE(8, 10); central.writeUInt16LE(0, 12)
  central.writeUInt16LE(0, 14); central.writeUInt32LE(0, 16); central.writeUInt32LE(data.length, 20)
  central.writeUInt32LE(Buffer.byteLength(content), 24); central.writeUInt16LE(nameBuf.length, 28)
  central.writeUInt16LE(0, 30); central.writeUInt16LE(0, 32); central.writeUInt16LE(0, 34)
  central.writeUInt16LE(0, 36); central.writeUInt32LE(0, 38); central.writeUInt32LE(0, 42)
  const body = Buffer.concat([local, nameBuf, data])
  const cd = Buffer.concat([central, nameBuf])
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(0, 4); eocd.writeUInt16LE(0, 6)
  eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10); eocd.writeUInt32LE(cd.length, 12)
  eocd.writeUInt32LE(body.length, 16); eocd.writeUInt16LE(0, 20)
  return Buffer.concat([body, cd, eocd])
}

/* ---- changedSince ---- */
{
  const mods = new Map([
    ['https://x/a', '2026-12-10'],
    ['https://x/b', '2026-12-11T05:40:00Z'],
  ])
  const since = new Date('2026-12-11T05:30:00Z')
  const out = changedSince(['https://x/a', 'https://x/b', 'https://x/c'], mods, since)
  check('changedSince keeps newer and no-lastmod, drops older', out.includes('https://x/b') && out.includes('https://x/c') && !out.includes('https://x/a'))
  check('changedSince null watermark returns all', changedSince(['https://x/a'], mods, null).length === 1)
  const bad = new Map([['https://x/d', 'not-a-date']])
  check('changedSince keeps malformed lastmod', changedSince(['https://x/d'], bad, since).length === 1)
  // Regression: generate-seo.mjs emits date-only lastmods. A same-day update
  // must be submitted even when the watermark is later that day.
  const dayOnly = new Map([['https://x/e', '2026-12-11']])
  check('changedSince date-only same-day is inclusive', changedSince(['https://x/e'], dayOnly, since).length === 1)
  check('changedSince date-only older day is dropped', changedSince(['https://x/a'], mods, since).length === 0)
  // Regression: impossible calendar dates must be kept, never silently
  // dropped by a lenient Date.parse. Strict round-trip validation keeps
  // anything that is not a real calendar date.
  for (const [name, stamp] of [
    ['zero month', '2026-00-00'],
    ['zero year', '0000-00-00'],
    ['feb 30', '2026-02-30'],
    ['month 13', '2026-13-01'],
  ]) {
    check(`changedSince keeps impossible date-only (${name})`, changedSince(['https://x/z'], new Map([['https://x/z', stamp]]), since).length === 1)
  }
  // A valid older date-only is still dropped; validation must not make
  // everything stick.
  check('changedSince valid older date-only still dropped', changedSince(['https://x/y'], new Map([['https://x/y', '2026-12-09']]), since).length === 0)
}

/* ---- pingIndexNow ---- */
{
  const records = []
  const rec = (n, ok, d) => records.push([n, ok, d])
  const okFetch = async () => ({ status: 200 })
  check('IndexNow 200 ok', await pingIndexNow({ site: 'https://x', key: 'k', urls: ['https://x/a'], fetchImpl: okFetch, record: rec }) === true)
  const accFetch = async () => ({ status: 202 })
  check('IndexNow 202 ok', await pingIndexNow({ site: 'https://x', key: 'k', urls: ['https://x/a'], fetchImpl: accFetch, record: rec }) === true)
  const badFetch = async () => ({ status: 500 })
  check('IndexNow 500 fails the run', await pingIndexNow({ site: 'https://x', key: 'k', urls: ['https://x/a'], fetchImpl: badFetch, record: rec }) === false)
  const throwFetch = async () => { throw new Error('boom') }
  check('IndexNow exception fails the run', await pingIndexNow({ site: 'https://x', key: 'k', urls: ['https://x/a'], fetchImpl: throwFetch, record: rec }) === false)
  check('IndexNow empty list is not a failure', await pingIndexNow({ site: 'https://x', key: 'k', urls: [], fetchImpl: okFetch, record: rec }) === true)
}

/* ---- lastRealScan ---- */
const run = (id, attempt, extra = {}) => ({ id, run_attempt: attempt, head_branch: 'main', created_at: '2026-12-11T05:37:00Z', ...extra })
const markerPayload = (runId, attempt, started, completed) =>
  JSON.stringify({ marker: 'seo-scan-ok', run: runId, attempt, scan_started_at: started, completed_at: completed })

function stubFetch(routes) {
  return async (url) => {
    for (const [match, responder] of routes) {
      if (url.includes(match)) {
        const r = await responder(url)
        if (r === null) return { ok: false, status: 500, json: async () => null, arrayBuffer: async () => new ArrayBuffer(0) }
        if (Buffer.isBuffer(r)) return { ok: true, status: 200, json: async () => null, arrayBuffer: async () => r.buffer.slice(r.byteOffset, r.byteOffset + r.length) }
        return { ok: true, status: 200, json: async () => r, arrayBuffer: async () => new ArrayBuffer(0) }
      }
    }
    return { ok: false, status: 404, json: async () => null, arrayBuffer: async () => new ArrayBuffer(0) }
  }
}

// a) Delayed arrival: the watermark is the marker's scan_started_at, not the
//    run's creation time; a markerless newer skip is passed over.
{
  const zip = makeZip('seo-scan-ok.json', markerPayload(10, 1, '2026-12-10T06:00:00Z', '2026-12-10T06:05:00Z'))
  const f = stubFetch([
    ['workflows/seo-watch.yml/runs', () => ({ total_count: 2, workflow_runs: [run(11, 1), run(10, 1, { created_at: '2026-12-10T05:50:00Z' })] })],
    ['runs/11/artifacts', () => ({ total_count: 0, artifacts: [] })],
    ['runs/10/artifacts', () => ({ total_count: 1, artifacts: [{ id: 77, name: 'seo-scan-ok-attempt-1', expired: false }] })],
    ['artifacts/77/zip', () => zip],
  ])
  const r = await lastRealScan({ repo: 'a/b', token: 't', fetchImpl: f })
  check('watermark uses marker scan_started_at past a newer skip', r && r.runId === 10 && r.scanStartedAt.toISOString() === '2026-12-10T06:00:00.000Z')
}

// b) Rerun across slots: only the artifact named for the CURRENT attempt counts.
{
  const zip = makeZip('seo-scan-ok.json', markerPayload(20, 2, '2026-12-11T05:40:00Z', '2026-12-11T05:41:00Z'))
  const f = stubFetch([
    ['workflows/seo-watch.yml/runs', () => ({ total_count: 1, workflow_runs: [run(20, 2)] })],
    ['runs/20/artifacts', () => ({ total_count: 1, artifacts: [{ id: 78, name: 'seo-scan-ok-attempt-1', expired: false }] })],
    ['artifacts/78/zip', () => zip],
  ])
  check('rerun: attempt-1 marker does not validate attempt 2', (await lastRealScan({ repo: 'a/b', token: 't', fetchImpl: f })) === null)
}

// c) Missing/expired markers and faults all read as "no proven scan".
{
  const f1 = stubFetch([
    ['workflows/seo-watch.yml/runs', () => ({ total_count: 1, workflow_runs: [run(30, 1)] })],
    ['runs/30/artifacts', () => ({ total_count: 1, artifacts: [{ id: 79, name: 'seo-scan-ok-attempt-1', expired: true }] })],
  ])
  check('expired marker: null', (await lastRealScan({ repo: 'a/b', token: 't', fetchImpl: f1 })) === null)

  const zipBad = makeZip('seo-scan-ok.json', markerPayload(31, 1, 'not-a-date', '2026-12-11T05:41:00Z'))
  const f2 = stubFetch([
    ['workflows/seo-watch.yml/runs', () => ({ total_count: 1, workflow_runs: [run(31, 1)] })],
    ['runs/31/artifacts', () => ({ total_count: 1, artifacts: [{ id: 80, name: 'seo-scan-ok-attempt-1', expired: false }] })],
    ['artifacts/80/zip', () => zipBad],
  ])
  check('malformed scan_started_at: null', (await lastRealScan({ repo: 'a/b', token: 't', fetchImpl: f2 })) === null)

  const f3 = stubFetch([
    ['workflows/seo-watch.yml/runs', () => ({ total_count: 1, workflow_runs: [run(32, 1)] })],
    ['runs/32/artifacts', () => null],
  ])
  check('artifacts API fault: null', (await lastRealScan({ repo: 'a/b', token: 't', fetchImpl: f3 })) === null)

  const f4 = stubFetch([
    ['workflows/seo-watch.yml/runs', () => ({ total_count: 1, workflow_runs: [run(33, 1)] })],
    ['runs/33/artifacts', () => ({ total_count: 1, artifacts: [{ id: 81, name: 'seo-scan-ok-attempt-1', expired: false }] })],
    ['artifacts/81/zip', () => null],
  ])
  check('zip download fault: null', (await lastRealScan({ repo: 'a/b', token: 't', fetchImpl: f4 })) === null)
}

// d) Failed submission then retry: after a failed run (no marker), the next
//    read still finds the older proven scan, so nothing is lost between them.
{
  const zip = makeZip('seo-scan-ok.json', markerPayload(40, 1, '2026-12-09T20:40:00Z', '2026-12-09T20:43:00Z'))
  const f = stubFetch([
    ['workflows/seo-watch.yml/runs', () => ({ total_count: 2, workflow_runs: [run(41, 1), run(40, 1)] })],
    ['runs/41/artifacts', () => ({ total_count: 0, artifacts: [] })],
    ['runs/40/artifacts', () => ({ total_count: 1, artifacts: [{ id: 82, name: 'seo-scan-ok-attempt-1', expired: false }] })],
    ['artifacts/82/zip', () => zip],
  ])
  const r = await lastRealScan({ repo: 'a/b', token: 't', fetchImpl: f })
  check('failed run leaves older watermark intact for retry', r && r.runId === 40)
}

// e) unzipEntry round-trip.
{
  const zip = makeZip('seo-scan-ok.json', '{"a":1}')
  check('unzipEntry round-trips', unzipEntry(zip, 'seo-scan-ok.json').toString() === '{"a":1}')
}

// f) validateMarker: the one shared validation. Exact run and attempt, start
//    not after completion, no future or ancient timestamps.
{
  const now = Date.parse('2026-12-11T07:00:00Z')
  const base = { runId: 50, attempt: 2, now }
  const ok = JSON.parse(markerPayload(50, 2, '2026-12-11T05:40:00Z', '2026-12-11T05:41:00Z'))
  check('validateMarker accepts exact run+attempt', validateMarker(ok, base) === true)
  check('validateMarker rejects wrong run id', validateMarker({ ...ok, run: 51 }, base) === false)
  check('validateMarker rejects wrong attempt', validateMarker({ ...ok, attempt: 1 }, base) === false)
  check('validateMarker rejects future scan', validateMarker({ ...ok, scan_started_at: '2026-12-12T00:00:00Z' }, base) === false)
  check('validateMarker rejects completion before start', validateMarker({ ...ok, scan_started_at: '2026-12-11T05:50:00Z', completed_at: '2026-12-11T05:40:00Z' }, base) === false)
  check('validateMarker rejects missing times', validateMarker({ ...ok, scan_started_at: undefined }, base) === false)
  check('validateMarker rejects ancient scan', validateMarker({ ...ok, scan_started_at: '2026-10-01T00:00:00Z', completed_at: '2026-10-01T00:01:00Z' }, base) === false)
}

console.log('----')
console.log(`passed: ${pass}  failed: ${fail}`)
process.exit(fail === 0 ? 0 : 1)

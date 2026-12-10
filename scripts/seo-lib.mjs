/*
 * Testable pieces of the SEO watch. fetch and the report recorder are
 * injected, so tests stub the GitHub API and IndexNow with no network, no
 * credentials and no live endpoints. seo-watch.mjs wires the real ones in.
 */
import zlib from 'node:zlib'

/*
 * URLs whose sitemap lastmod is at or after the last proven scan. An entry
 * WITHOUT a lastmod is always kept: a watermark must never silently drop
 * changed URLs, and a missing lastmod means "unknown", not "unchanged".
 * generate-seo.mjs emits date-only lastmods (YYYY-MM-DD); those compare
 * inclusively by day, so an update made later on the watermark's own day is
 * still submitted. Timestamped lastmods compare as exact instants.
 */
export function changedSince(urls, mods, since) {
  if (!since) return urls
  const sinceDay = since.toISOString().slice(0, 10)
  const picked = []
  for (const url of urls) {
    const at = mods instanceof Map ? mods.get(url) : undefined
    if (!at) {
      picked.push(url)
      continue
    }
    if (at.length === 10) {
      // Date-only lastmod: inclusive same-day comparison, but only after the
      // value proves itself a real calendar date (round-trip through
      // Date.parse). A malformed ten-character value is kept, never dropped.
      const t = Date.parse(at)
      const valid = !Number.isNaN(t) && /^\d{4}-\d{2}-\d{2}$/.test(at) && new Date(t).toISOString().slice(0, 10) === at
      if (!valid || at >= sinceDay) picked.push(url)
      continue
    }
    const t = Date.parse(at)
    if (Number.isNaN(t) || t >= since.getTime()) picked.push(url)
  }
  return picked
}

/*
 * The one marker validation shared by the shell freshness rule (via
 * scripts/seo-verify-marker.mjs) and the watermark reader below: the payload
 * must name the exact run AND attempt, scan start must not come after
 * completion, and both must sit in sane bounds (not in the future, not older
 * than the artifact retention window). Anything else is not proof.
 */
export function validateMarker(payload, { runId, attempt, now = Date.now() }) {
  try {
    if (!payload || payload.marker !== 'seo-scan-ok') return false
    if (Number(payload.run) !== Number(runId)) return false
    if (Number(payload.attempt) !== Number(attempt)) return false
    const started = Date.parse(payload.scan_started_at)
    const completed = Date.parse(payload.completed_at)
    if (Number.isNaN(started) || Number.isNaN(completed)) return false
    if (started > completed) return false
    const skew = 5 * 60 * 1000
    if (started > now + skew || completed > now + skew) return false
    if (started < now - 40 * 86400000) return false
    return true
  } catch {
    return false
  }
}

/* Minimal ZIP reader: central directory only, stored or deflate entries. */
export function unzipEntry(buf, name) {
  let eocd = -1
  for (let i = buf.length - 22; i >= 0 && i >= buf.length - 65558; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('not a zip archive')
  const count = buf.readUInt16LE(eocd + 10)
  let off = buf.readUInt32LE(eocd + 16)
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new Error('bad central directory')
    const method = buf.readUInt16LE(off + 10)
    const csize = buf.readUInt32LE(off + 20)
    const nlen = buf.readUInt16LE(off + 28)
    const elen = buf.readUInt16LE(off + 30)
    const clen = buf.readUInt16LE(off + 32)
    const local = buf.readUInt32LE(off + 42)
    const fname = buf.toString('utf8', off + 46, off + 46 + nlen)
    if (fname === name) {
      const lnlen = buf.readUInt16LE(local + 26)
      const lelen = buf.readUInt16LE(local + 28)
      const data = buf.subarray(local + 30 + lnlen + lelen, local + 30 + lnlen + lelen + csize)
      if (method === 0) return data
      if (method === 8) return zlib.inflateRawSync(data)
      throw new Error(`unsupported zip method ${method}`)
    }
    off += 46 + nlen + elen + clen
  }
  throw new Error(`entry ${name} not found`)
}

/*
 * The last real scan: the newest successful seo-watch run on main whose
 * LATEST attempt carries the seo-scan-ok-attempt-<N> marker, verified on the
 * documented run-level artifacts endpoint (the per-attempt endpoint is not
 * reliable). The watermark is the marker payload's scan_started_at, never
 * the run's creation time, so a delayed or re-run slot cannot skew it and
 * scan start and completion stay separate. Returns
 * { scanStartedAt, completedAt, runId, attempt } or null on any fault,
 * incomplete history, missing/expired marker or malformed payload: a null
 * watermark submits every URL and can never silently drop a changed one.
 */
export async function lastRealScan({ repo, token, fetchImpl = fetch }) {
  if (!repo || !token) return null
  const headers = { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' }
  const getJson = async (url) => {
    const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(15000) })
    if (!res.ok) return null
    return res.json()
  }
  try {
    for (let page = 1; page <= 10; page++) {
      const data = await getJson(
        `https://api.github.com/repos/${repo}/actions/workflows/seo-watch.yml/runs?status=success&branch=main&per_page=100&page=${page}`,
      )
      if (!data) return null
      const pageRuns = data.workflow_runs || []
      const runs = pageRuns.filter((run) => (run.head_branch || 'main') === 'main')
      for (const run of runs) {
        const attempt = run.run_attempt || 1
        const arts = await getJson(`https://api.github.com/repos/${repo}/actions/runs/${run.id}/artifacts?per_page=100`)
        if (!arts) return null
        const list = arts.artifacts || []
        if (typeof arts.total_count === 'number' && arts.total_count > list.length) return null
        const marker = list.find((a) => a.name === `seo-scan-ok-attempt-${attempt}` && !a.expired)
        if (!marker) continue
        const zipRes = await fetchImpl(`https://api.github.com/repos/${repo}/actions/artifacts/${marker.id}/zip`, {
          headers,
          signal: AbortSignal.timeout(30000),
        })
        if (!zipRes.ok) return null
        const buf = Buffer.from(await zipRes.arrayBuffer())
        let payload
        try {
          payload = JSON.parse(unzipEntry(buf, 'seo-scan-ok.json').toString('utf8'))
        } catch {
          return null // unreadable marker download: unknown, never fresh
        }
        if (!validateMarker(payload, { runId: run.id, attempt })) continue // wrong run/attempt or insane times: unproven, keep looking
        return { scanStartedAt: new Date(payload.scan_started_at), completedAt: payload.completed_at, runId: run.id, attempt }
      }
      if (pageRuns.length < 100) return null // list exhausted; no proven scan found
    }
    return null // page cap: treat as unknown, never as fresh
  } catch {
    return null
  }
}

/* Submit changed URLs to IndexNow. Returns whether the submission succeeded. */
export async function pingIndexNow({ site, key, urls, fetchImpl = fetch, record = () => {} }) {
  if (!urls.length) {
    record('IndexNow ping', true, 'skipped · no changed URLs since the last proven scan')
    return true // nothing to submit is not a failure
  }
  try {
    const res = await fetchImpl('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: new URL(site).host,
        key,
        keyLocation: `${site}/${key}.txt`,
        urlList: urls,
      }),
      signal: AbortSignal.timeout(20000),
    })
    const ok = res.status === 200 || res.status === 202
    record('IndexNow ping', ok, `HTTP ${res.status} · ${urls.length} changed URLs`)
    return ok
  } catch (error) {
    record('IndexNow ping', false, error.message)
    return false
  }
}

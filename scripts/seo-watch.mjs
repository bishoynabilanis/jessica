/**
 * Daily SEO watcher.
 *
 * Runs on a GitHub Actions schedule (and manually). It checks that the public
 * site is still crawlable, that the sitemap and every URL in it answer 200,
 * pings IndexNow, and — when a Google service account is configured — reports
 * the Search Console sitemap status and the index status of the key pages.
 *
 * No secrets are required for the health checks. The Google part is optional
 * and keyless: it uses the OIDC access token from the workflow's
 * google-github-actions auth step, scoped by the provider's attribute
 * condition to this repository, the protected main branch and this workflow.
 * No long-lived service account JSON key is read anywhere.
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import { changedSince, lastRealScan, pingIndexNow } from './seo-lib.mjs'

const SCAN_STARTED_AT = new Date()

const SITE = (process.env.SITE_URL || 'https://bishoynabilanis.github.io/jessica').replace(/\/+$/, '')
const SITE_URL = (process.env.GSC_SITE_URL || `${SITE}/`).replace(/\/?$/, '/')
const SITEMAP_URL = process.env.SITEMAP_URL || `${SITE}/sitemap.xml`
const NTFY_TOPIC = (process.env.NTFY_TOPIC || '').trim()
const INDEXNOW_KEY = process.env.INDEXNOW_KEY || '8f3c1d7a9b2e6f405a1c8d3e7b9f2a64'
const UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
const KEY_PAGES = [
  `${SITE}/welcome/`,
  `${SITE}/welcome/en/`,
  `${SITE}/welcome/grades/`,
  `${SITE}/welcome/grades/primary-4/`,
  `${SITE}/welcome/grades/prep-3/`,
  `${SITE}/welcome/quiz/prep-3/`,
  `${SITE}/welcome/guides/study-method/`,
  `${SITE}/welcome/install/`,
  `${SITE}/welcome/topics/`,
  `${SITE}/welcome/topics/parents/`,
  `${SITE}/welcome/bank/`,
  `${SITE}/welcome/focus/`,
  `${SITE}/welcome/features/`,
  `${SITE}/welcome/features/virtual-labs/`,
  `${SITE}/welcome/en/features/virtual-labs/`,
  `${SITE}/welcome/en/bank/`,
  `${SITE}/welcome/en/quiz/`,
  `${SITE}/welcome/en/topics/`,
]

const rows = []
const problems = []
function record(name, ok, detail) {
  rows.push({ name, ok, detail })
  if (!ok) problems.push(`${name}: ${detail}`)
}

async function get(url, options = {}) {
  const response = await fetch(url, {
    redirect: 'follow',
    signal: AbortSignal.timeout(30000),
    ...options,
    headers: { 'User-Agent': UA, ...(options.headers || {}) },
  })
  const text = await response.text()
  return { status: response.status, type: response.headers.get('content-type') || '', text }
}

function canonicalOf(html) {
  return html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)/i)?.[1] || ''
}

/* ------------------------------- health ------------------------------- */

const lastmods = new Map()

async function checkSitemap() {
  try {
    const res = await get(SITEMAP_URL)
    // /sitemap.xml is an index over per-family child sitemaps. Expand it, so the
    // watchdog still counts and checks every page URL rather than three files.
    const children = [...res.text.matchAll(/<sitemap>[\s\S]*?<loc>([^<]+)<\/loc>[\s\S]*?<\/sitemap>/g)].map((match) => match[1].trim())
    const docs = [res.text]
    for (const child of children) {
      try {
        docs.push((await get(child)).text)
      } catch {
        /* a child that will not load shows up as missing URLs below */
      }
    }
    const urls = []
    for (const doc of docs) {
      for (const match of doc.matchAll(/<loc>([^<]+)<\/loc>/g)) {
        const loc = match[1].trim()
        if (!children.includes(loc)) urls.push(loc)
      }
      for (const block of doc.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
        const loc = block[1].match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim()
        const mod = block[1].match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]?.trim()
        if (loc && mod) lastmods.set(loc, mod)
      }
    }
    record('Sitemap', res.status === 200 && res.type.includes('xml') && urls.length > 0, `${res.status} · ${urls.length} URLs in ${docs.length} file(s) · ${res.type || 'no type'}`)
    return urls
  } catch (error) {
    record('Sitemap', false, error.message)
    return []
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function checkUrls(urls) {
  let bad = 0
  for (const url of urls) {
    let res = null
    let error = null
    let attempts = 0
    // Retry with backoff: GitHub Pages serves short 503s while a deploy is mid-flight.
    while (attempts < 3) {
      if (attempts) await sleep(15000 * attempts)
      attempts++
      try {
        res = await get(url)
        error = null
      } catch (e) {
        error = e
        continue
      }
      if (res.status === 200) break
    }
    const name = url.replace(SITE, '') || '/'
    if (error) {
      bad += 1
      record(name, false, `${error.message} (${attempts} attempts)`)
      continue
    }
    const ok = res.status === 200 && /<title>/i.test(res.text) && Boolean(canonicalOf(res.text))
    if (!ok) bad += 1
    record(name, ok, `${res.status}${ok ? '' : ' · missing title/canonical'}${attempts > 1 ? ` · ${attempts} attempts` : ''}`)
  }
  return bad
}

/* ---------------------------- video title drift --------------------------- */

/* oEmbed title for a video id (no API key), same retry/backoff as checkUrls. */
async function oembedTitle(videoId) {
  const api = `https://www.youtube.com/oembed?url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3D${videoId}&format=json`
  let attempts = 0
  while (attempts < 3) {
    if (attempts) await sleep(15000 * attempts)
    attempts++
    let res = null
    try {
      res = await get(api)
    } catch {
      continue
    }
    if (res.status === 401 || res.status === 404) return { gone: res.status }
    if (res.status === 200) {
      try {
        return { title: JSON.parse(res.text).title || '' }
      } catch {
        return { title: '' }
      }
    }
  }
  return {}
}

const decodeEntities = (s) =>
  (s || '')
    .replace(/&#(x?[0-9a-f]+);/gi, (m, c) => {
      const n = parseInt(c.replace(/^x/i, ''), /^x/i.test(c) ? 16 : 10)
      return Number.isNaN(n) || n > 0x10ffff ? m : String.fromCodePoint(n)
    })
    .replace(/&(amp|lt|gt|quot|apos);/gi, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" })[e.toLowerCase()] ?? m)
const normTitle = (s) => decodeEntities(s).normalize('NFKC').replace(/\s+/g, ' ').trim()

/* Every /articles/ page that embeds a video keeps its <title> equal to the video's live title. */
async function checkTitleDrift(urls) {
  let drift = 0
  for (const url of urls.filter((u) => u.includes('/articles/'))) {
    const name = `title drift ${url.replace(SITE, '')}`
    const page = await get(url).catch(() => null)
    if (!page || page.status !== 200) continue // page health is checkUrls' beat
    const video = page.text.match(/youtube\.com\/watch\?v=([\w-]{11})/)?.[1]
    if (!video) continue // article pages without a video are by design
    const live = await oembedTitle(video)
    if (live.gone) {
      drift++
      record(name, false, `video ${video} answers ${live.gone}`)
      continue
    }
    if (!live.title) {
      drift++
      record(name, false, `oEmbed for ${video} gave no title after 3 attempts`)
      continue
    }
    const pageTitle = normTitle(page.text.match(/<title>([^<]+)/i)?.[1])
    const ok = pageTitle === normTitle(live.title)
    if (!ok) drift++
    record(name, ok, ok ? 'matches' : `page "${pageTitle}" vs video "${live.title}"`)
  }
  return drift
}

/* --------------------------- Search Console --------------------------- */

async function searchAnalytics(token, dimension, rowLimit) {
  const fmt = (date) => date.toISOString().slice(0, 10)
  const body = {
    startDate: fmt(new Date(Date.now() - 28 * 86400000)),
    endDate: fmt(new Date()),
    rowLimit,
    dataType: 'web',
  }
  if (dimension) body.dimensions = [dimension]
  const res = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE_URL)}/searchAnalytics/query`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    },
  )
  const data = await res.json()
  if (!res.ok) throw new Error(data.error?.message || `searchAnalytics HTTP ${res.status}`)
  return (data.rows || []).map((row) => ({
    key: dimension ? row.keys?.[0] || '' : '',
    clicks: row.clicks || 0,
    impressions: row.impressions || 0,
    ctr: row.ctr || 0,
    position: row.position || 0,
  }))
}

async function gscReport(token) {
  const api = 'https://www.googleapis.com/webmasters/v3/sites'
  const sitemapRes = await fetch(`${api}/${encodeURIComponent(SITE_URL)}/sitemaps`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20000),
  })
  const sitemapData = await sitemapRes.json()
  if (!sitemapRes.ok) throw new Error(sitemapData.error?.message || `sitemaps HTTP ${sitemapRes.status}`)
  const sitemaps = (sitemapData.sitemap || []).map((item) => ({
    path: item.path,
    type: item.type || 'unknown',
    isPending: Boolean(item.isPending),
    errors: item.errors || 0,
    warnings: item.warnings || 0,
    lastSubmitted: item.lastSubmitted || '',
    lastDownloaded: item.lastDownloaded || '',
    submitted: (item.contents || []).reduce((sum, part) => sum + Number(part.submitted || 0), 0),
  }))

  const inspections = []
  for (const url of KEY_PAGES) {
    try {
      const res = await fetch('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ inspectionUrl: url, siteUrl: SITE_URL, languageCode: 'en' }),
        signal: AbortSignal.timeout(20000),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`)
      const index = data.inspectionResult?.indexStatusResult || {}
      inspections.push({
        url,
        verdict: index.verdict || 'UNKNOWN',
        coverage: index.coverageState || '',
        crawl: index.pageFetchState || '',
        lastCrawl: index.lastCrawlTime || '',
      })
    } catch (error) {
      inspections.push({ url, verdict: 'ERROR', coverage: error.message, crawl: '', lastCrawl: '' })
    }
  }

  let analytics = null
  try {
    analytics = {
      totals: (await searchAnalytics(token, null, 1))[0] || { clicks: 0, impressions: 0, ctr: 0, position: 0 },
      queries: await searchAnalytics(token, 'query', 15),
      pages: await searchAnalytics(token, 'page', 10),
    }
  } catch (error) {
    analytics = { error: error.message, totals: null, queries: [], pages: [] }
  }

  return { sitemaps, inspections, analytics }
}

async function repairSitemaps(token) {
  const api = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(SITE_URL)}/sitemaps`
  const headers = { Authorization: `Bearer ${token}` }
  let list = []
  try {
    const res = await fetch(api, { headers, signal: AbortSignal.timeout(20000) })
    const data = await res.json()
    if (res.ok) list = data.sitemap || []
  } catch {
    /* the submit below still runs */
  }
  // Every entry that is not the canonical XML sitemap is a page submitted by
  // mistake (Google tries to parse HTML as XML and reports "Couldn't fetch").
  const bogus = list.filter((item) => item.path !== SITEMAP_URL)
  let removed = 0
  for (const item of bogus) {
    try {
      const res = await fetch(`${api}/${encodeURIComponent(item.path)}`, {
        method: 'DELETE',
        headers,
        signal: AbortSignal.timeout(20000),
      })
      if (res.ok) removed += 1
    } catch {
      /* keep going; the report shows what is left */
    }
  }
  record('Sitemap cleanup', removed === bogus.length, `${removed}/${bogus.length} stale entries removed`)

  const endpoint = `${api}/${encodeURIComponent(SITEMAP_URL)}`
  await fetch(endpoint, { method: 'DELETE', headers, signal: AbortSignal.timeout(20000) }).catch(() => {})
  const put = await fetch(endpoint, { method: 'PUT', headers, signal: AbortSignal.timeout(20000) })
  record('Sitemap submitted', put.ok, `HTTP ${put.status} · ${SITEMAP_URL}`)
}

/* -------------------------------- report ------------------------------ */

function markdown(report) {
  const lines = [`# SEO watch — ${new Date().toISOString().slice(0, 10)}`, '', '## Site health', '', '| Check | Result |', '| --- | --- |']
  for (const row of rows) lines.push(`| ${row.ok ? '✅' : '❌'} ${row.name} | ${row.detail} |`)

  if (report) {
    lines.push('', '## Search Console — sitemaps', '', '| Sitemap | Type | Last read | Pending | Submitted | Errors | Warnings |', '| --- | --- | --- | --- | --- | --- | --- |')
    if (!report.sitemaps.length) lines.push('| — | — | — | — | — | — | — |')
    for (const item of report.sitemaps) {
      lines.push(
        `| ${item.path.replace(SITE, '')} | ${item.type} | ${item.lastDownloaded ? item.lastDownloaded.slice(0, 10) : 'not read yet'} | ${item.isPending ? 'yes' : 'no'} | ${item.submitted} | ${item.errors} | ${item.warnings} |`,
      )
    }
    lines.push('', '## Search Console — index status', '', '| URL | Verdict | Coverage | Fetch | Last crawl |', '| --- | --- | --- | --- | --- |')
    for (const item of report.inspections) {
      lines.push(`| ${item.url.replace(SITE, '')} | ${item.verdict} | ${item.coverage} | ${item.crawl} | ${item.lastCrawl ? item.lastCrawl.slice(0, 10) : '—'} |`)
    }

    const analytics = report.analytics
    if (analytics?.error) {
      lines.push('', '## Search Console — last 28 days', '', `⚠️ Search Analytics unavailable: ${analytics.error}`)
    } else if (analytics) {
      const { totals } = analytics
      lines.push(
        '',
        '## Search Console — last 28 days',
        '',
        `**${totals.clicks}** clicks · **${totals.impressions}** impressions · CTR **${(totals.ctr * 100).toFixed(1)}%** · avg position **${totals.position.toFixed(1)}**`,
      )

      lines.push('', '### Top queries', '', '| Query | Clicks | Impressions | CTR | Position |', '| --- | --- | --- | --- | --- |')
      if (!analytics.queries.length) lines.push('| — no query data yet — | | | | |')
      for (const row of analytics.queries) {
        lines.push(`| ${row.key} | ${row.clicks} | ${row.impressions} | ${(row.ctr * 100).toFixed(1)}% | ${row.position.toFixed(1)} |`)
      }

      lines.push('', '### Top pages', '', '| Page | Clicks | Impressions | CTR | Position |', '| --- | --- | --- | --- | --- |')
      if (!analytics.pages.length) lines.push('| — no page data yet — | | | | |')
      for (const row of analytics.pages) {
        lines.push(`| ${row.key.replace(SITE, '')} | ${row.clicks} | ${row.impressions} | ${(row.ctr * 100).toFixed(1)}% | ${row.position.toFixed(1)} |`)
      }
    }
  } else {
    lines.push('', '## Search Console', '', 'Not configured. The repaired watch job carries no Google identity; Search Console diagnostics stay out until a separate, owner-approved step restores them after the IAM boundary is verified.', '', 'See `marketing/growth/automation-ar.md` for the 10-minute setup.')
  }

  lines.push('', '## What to do', '', problems.length ? problems.map((item) => `- ${item}`).join('\n') : '- Everything looks healthy. Indexing changes can take a few days.')
  return lines.join('\n')
}

async function notify(text) {
  if (!NTFY_TOPIC) return
  if (!problems.length && !badUrls && !process.env.NOTIFY_ON_SUCCESS) return
  try {
    await fetch(`https://ntfy.sh/${NTFY_TOPIC}`, {
      method: 'POST',
      headers: { Title: 'Jessica SEO watch', Tags: problems.length ? 'warning' : 'white_check_mark', Priority: problems.length ? 'high' : 'default' },
      body: text.slice(0, 3800),
      signal: AbortSignal.timeout(15000),
    })
  } catch {
    /* notifications must never break the job */
  }
}

/* --------------------------------- run -------------------------------- */

const urls = await checkSitemap()
const badUrls = await checkUrls(urls.length ? urls : KEY_PAGES)
await checkTitleDrift(urls)
// The watermark is the scan start recorded in the completion marker of the
// last proven run, never the run's creation time. No marker (missing or
// expired) means marker loss, not a planned skip, and submits every URL.
const proven = await lastRealScan({ repo: process.env.GITHUB_REPOSITORY, token: process.env.GITHUB_TOKEN })
record(
  'IndexNow watermark',
  true,
  proven
    ? `scan ${proven.scanStartedAt.toISOString()} · run ${proven.runId} attempt ${proven.attempt}`
    : 'no completion marker found (missing or expired, not a planned skip) · submitting all URLs',
)
const indexNowOk = await pingIndexNow({
  site: SITE,
  key: INDEXNOW_KEY,
  urls: urls.length ? changedSince(urls, lastmods, proven?.scanStartedAt || null) : KEY_PAGES,
  record,
})

let report = null
try {
  const token = process.env.GSC_ACCESS_TOKEN || ''
  if (token && process.env.SITEMAP_RESET === '1') {
    await repairSitemaps(token)
  }
  if (token) report = await gscReport(token)
} catch (error) {
  record('Search Console API', false, error.message)
}

const text = markdown(report)
console.log(text)
fs.writeFileSync('seo-report.md', `${text}\n`)
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`)
await notify(text)
// The completion marker is written only when the scan itself finished and the
// IndexNow submission succeeded. It means "scan completed", never "indexed".
// A skipped or failed run leaves no marker, so the freshness rule and the
// IndexNow watermark never advance past an incomplete run.
const scanComplete = badUrls === 0 && indexNowOk && !problems.some((item) => item.startsWith('Sitemap:'))
if (scanComplete) {
  fs.writeFileSync(
    'seo-scan-ok.json',
    `${JSON.stringify({ marker: 'seo-scan-ok', run: process.env.GITHUB_RUN_ID || null, attempt: Number(process.env.GITHUB_RUN_ATTEMPT || 1), scan_started_at: SCAN_STARTED_AT.toISOString(), completed_at: new Date().toISOString() })}\n`,
  )
}
if (!scanComplete) process.exitCode = 1

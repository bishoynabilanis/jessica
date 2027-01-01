import fs from 'node:fs'
import path from 'node:path'

import { VIDEOS } from './watch-videos-data.mjs'

/**
 * Builds /welcome/feed.xml from the generated pages themselves, so the feed can
 * never drift from the real titles and descriptions. Feed readers, Bing and a
 * few aggregators pick this up even when they ignore the sitemap.
 */
const BASE = 'https://bishoynabilanis.github.io/jessica'
const ROOT = 'public/welcome'
const SKIP = new Set(['en'])

function walk(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || SKIP.has(entry.name)) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(full))
    else if (entry.name === 'index.html') out.push(full)
  }
  return out
}

function read(file) {
  const html = fs.readFileSync(file, 'utf8')
  const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim() || ''
  const description =
    html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i)?.[1]?.trim() || ''
  const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)?.[1]?.trim() || ''
  const hero = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() || ''
  return { title, description, canonical, hero }
}

const escape = (value) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const files = walk(ROOT)
const items = []

for (const file of files) {
  const { title, description, canonical, hero } = read(file)
  if (!canonical || !title) continue
  items.push({ title, description: description || hero, url: canonical, file })
}

const priority = (item) => {
  if (item.url.endsWith('/welcome/')) return 0
  if (item.url.includes('/topics/')) return 1
  if (item.url.includes('/guides/')) return 2
  if (item.url.includes('/quiz/')) return 3
  if (item.url.includes('/grades/')) return 4
  return 5
}

items.sort((a, b) => priority(a) - priority(b) || a.url.localeCompare(b.url))

// Content pages carry their own publication date in the data that builds them, so
// the feed can list the newest lessons and articles without inventing dates.
const CONTENT_LIMIT = 30
const iso = (value) => (/^\d{4}-\d{2}-\d{2}T/.test(value || '') ? value : '')
const pubDate = (value) => (iso(value) ? new Date(value).toUTCString() : '')

function contentItem(dir, slug, date) {
  const file = path.join(dir, slug, 'index.html')
  if (!fs.existsSync(file)) return null
  const { title, description, canonical, hero } = read(file)
  if (!canonical || !title) return null
  return { title, description: description || hero, url: canonical, date: iso(date) }
}

const lessons = VIDEOS.filter((v) => !v.unavailable && v.youtubeId)
  .slice()
  .sort((a, b) => (iso(b.uploadDate) || '').localeCompare(iso(a.uploadDate) || ''))
  .slice(0, CONTENT_LIMIT)
  .map((v) => contentItem(path.join('public', 'watch'), v.id, v.uploadDate))
  .filter(Boolean)

const articleDir = path.join('scripts', 'articles', 'data')
const articles = fs
  .readdirSync(articleDir)
  .filter((name) => name.endsWith('.json'))
  .map((name) => {
    const slug = name.slice(0, -5)
    // A replaced video carries its own, newer date. Sorting on the article's
    // original upload_date kept a repointed lesson in its old slot, so a lesson
    // whose video published today never reached the feed window at all.
    let date = ''
    try {
      const data = JSON.parse(fs.readFileSync(path.join(articleDir, name), 'utf8'))
      date = data.video_upload_date || data.upload_date || ''
    } catch { date = '' }
    return { slug, date }
  })
  .filter((a) => iso(a.date))
  .sort((a, b) => b.date.localeCompare(a.date))
  .slice(0, CONTENT_LIMIT)
  .map((a) => contentItem(path.join('public', 'articles'), a.slug, a.date))
  .filter(Boolean)

// The four term-review pages are built from scripts/articles/review_t1.json, not from a
// per-lesson file in scripts/articles/data, so the article scan above never saw them and
// the exam-season pages were missing from the feed entirely (idea 327). Their date is the
// last-update date the page prints for a reader, so the item carries the date the page
// shows rather than one invented here.
const reviewSlugs = fs.existsSync(path.join('public', 'articles'))
  ? fs.readdirSync(path.join('public', 'articles')).filter((name) => /^review-t1-/.test(name)).sort()
  : []
const reviews = reviewSlugs
  .map((slug) => {
    const file = path.join('public', 'articles', slug, 'index.html')
    if (!fs.existsSync(file)) return null
    const html = fs.readFileSync(file, 'utf8')
    const day = html.match(/<p class="pubdate">[^<]*<time datetime="(\d{4}-\d{2}-\d{2})"/)?.[1]
    if (!day) return null
    return contentItem(path.join('public', 'articles'), slug, `${day}T00:00:00+04:00`)
  })
  .filter(Boolean)

items.push(...lessons, ...articles, ...reviews)

// Newest first. A reader with no pubDate orders an RSS feed by position, so the
// static pages used to fill the top of the feed and the newest lesson sat at
// item 135 of 194. Dated content leads, newest first; the undated static pages
// follow in the order the priority sort above already gave them.
{
  const dated = items.filter((item) => iso(item.date))
  const undated = items.filter((item) => !iso(item.date))
  const stamp = (item) => {
    const t = Date.parse(item.date)
    return Number.isNaN(t) ? 0 : t
  }
  dated.sort((a, b) => stamp(b) - stamp(a))
  items.length = 0
  items.push(...dated, ...undated)
}

// Build time is not the publication time of these pages or a content-change date.
// RSS allows both date fields to be omitted when there is no verified source.
const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Jessica — كتب الوزارة، مدرس ذكي، واختبار ٦٠ ثانية</title>
    <link>${BASE}/welcome/</link>
    <description>صفحات Jessica لطلاب مصر من أولى ابتدائي لتالتة إعدادي: كتب الوزارة PDF، اختبارات ٦٠ ثانية، أدلة مذاكرة، ودليل تثبيت التطبيق.</description>
    <language>ar</language>
    <atom:link href="${BASE}/welcome/feed.xml" rel="self" type="application/rss+xml" />
${items
  .map(
    (item) => `    <item>
      <title>${escape(item.title)}</title>
      <link>${item.url}</link>
      <guid isPermaLink="true">${item.url}</guid>
      <description>${escape(item.description)}</description>${item.date ? `\n      <pubDate>${pubDate(item.date)}</pubDate>` : ''}
    </item>`,
  )
  .join('\n')}
  </channel>
</rss>
`

fs.writeFileSync(path.join(ROOT, 'feed.xml'), feed)
console.log(`feed: ${items.length} items`)
